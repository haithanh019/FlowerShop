using System.Collections.Concurrent;
using FlowerShop.Application.Common.Messaging;
using FlowerShop.Application.Interfaces.Services;
using FlowerShop.Domain.Common;
using FlowerShop.Domain.Entities;
using FlowerShop.Domain.Enums;
using FlowerShop.Domain.Interfaces;
using FlowerShop.Infrastructure.Data;
using FlowerShop.Infrastructure.Email;
using FlowerShop.Infrastructure.Telegram;
using FlowerShop.IntegrationTests.Helpers;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Xunit;

namespace FlowerShop.IntegrationTests.Application;

public sealed class OutboxDispatcherTests
{
    [Fact]
    public async Task FailedMessage_ShouldWaitAndThenBeSentOnce()
    {
        await WithDatabaseAsync(async s =>
        {
            var id = await QueueAsync(s, OutboxMessageKind.OrderPlaced);
            s.Sender.Failure = new TimeoutException("server text that must not be stored");
            await RunAsync(s);
            var message = await GetAsync(s, id);
            Assert.Equal((OutboxMessageStatus.Pending, 1, "TimeoutException"), (message.Status, message.Attempts, message.LastError));
            Assert.True(message.NextAttemptAt > DateTime.UtcNow.AddMinutes(1));

            s.Sender.Failure = null;
            await RunAsync(s);
            Assert.Empty(s.Sender.Sent);
            await s.Db.OutboxMessages.Where(x => x.Id == id)
                .ExecuteUpdateAsync(p => p.SetProperty(x => x.NextAttemptAt, DateTime.UtcNow));
            await Task.WhenAll(RunAsync(s), RunAsync(s), RunAsync(s));
            Assert.Single(s.Sender.Sent);
            message = await GetAsync(s, id);
            Assert.Equal((OutboxMessageStatus.Sent, 2, null), (message.Status, message.Attempts, message.LastError));
            Assert.NotNull(message.SentAt);
        });
    }

    [Fact]
    public async Task HopelessMessages_ShouldBeGivenUpWithoutStoppingOthers()
    {
        await WithDatabaseAsync(async s =>
        {
            var missing = await QueueAsync(s, OutboxMessageKind.OrderPlaced, Guid.NewGuid());
            var old = await QueueAsync(s, OutboxMessageKind.OrderPlaced, created: DateTime.UtcNow.AddDays(-3));
            var good = await QueueAsync(s, OutboxMessageKind.OrderDelivered);
            await RunAsync(s);
            Assert.Equal((OutboxMessageStatus.Failed, "SUBJECT_NOT_FOUND"), await ResultAsync(s, missing));
            Assert.Equal((OutboxMessageStatus.Failed, "EXPIRED"), await ResultAsync(s, old));
            Assert.Equal((OutboxMessageStatus.Sent, null), await ResultAsync(s, good));
            Assert.Single(s.Sender.Sent);

            var refused = await QueueAsync(s, OutboxMessageKind.OrderPlaced);
            var last = await QueueAsync(s, OutboxMessageKind.OrderPlaced);
            await s.Db.OutboxMessages.Where(x => x.Id == last).ExecuteUpdateAsync(p => p.SetProperty(x => x.Attempts, 7));
            s.Sender.Failure = new MessageRejectedException("RECIPIENT_REFUSED");
            await RunAsync(s);
            Assert.Equal((OutboxMessageStatus.Failed, "RECIPIENT_REFUSED"), await ResultAsync(s, refused));
            Assert.Equal(OutboxMessageStatus.Failed, (await ResultAsync(s, last)).Status);
        });
    }

    [Fact]
    public async Task OrderMail_ShouldDescribeTheOrderAndEncodeNames()
    {
        await WithDatabaseAsync(async s =>
        {
            await QueueAsync(s, OutboxMessageKind.OrderPlaced);
            await RunAsync(s);
            var mail = Assert.Single(s.Sender.Sent);
            Assert.Equal((s.Customer.Email, $"Đã nhận đơn hàng {s.Order.OrderCode}"), (mail.To, mail.Subject));
            Assert.Contains($"https://shop.example.invalid/orders/{s.Order.Id:D}", mail.Text);
            Assert.Contains("chuyển khoản trước 17:15 20/12/2026", mail.Text);
            Assert.Contains("Hoa <b>hồng</b> × 2: 1.250.000 ₫", mail.Text);
            Assert.Contains("Tổng thanh toán: 1.280.000 ₫", mail.Text);
            Assert.Contains("Hoa &lt;b&gt;h", mail.Html);
            Assert.DoesNotContain("<b>hồng", mail.Html);
            Assert.DoesNotContain(s.Order.RecipientPhone, mail.Text + mail.Html);

            await s.Db.Orders.Where(x => x.Id == s.Order.Id)
                .ExecuteUpdateAsync(p => p.SetProperty(x => x.Status, OrderStatus.Cancelled));
            await s.Db.Payments.Where(x => x.OrderId == s.Order.Id)
                .ExecuteUpdateAsync(p => p.SetProperty(x => x.Status, PaymentStatus.RefundPending));
            await QueueAsync(s, OutboxMessageKind.OrderCancelled);
            await RunAsync(s);
            Assert.Contains(s.Sender.Sent, x => x.Text.Contains("sẽ hoàn lại số tiền"));
        });
    }

    [Fact]
    public async Task ShopNotices_ShouldBeSlowAndHoldNoPersonalData()
    {
        await WithDatabaseAsync(async s =>
        {
            await QueueAsync(s, OutboxMessageKind.ShopOrderPlaced);
            await QueueAsync(s, OutboxMessageKind.ShopOrderCancelled);
            await QueueAsync(s, OutboxMessageKind.ShopLowStock, s.ProductId);
            await QueueAsync(s, OutboxMessageKind.ShopRefundNeeded);
            await RunAsync(s);
            Assert.Equal(3, s.Notifier.Sent.Count);
            await RunAsync(s);
            Assert.Equal(4, s.Notifier.Sent.Count);
            Assert.Empty(s.Sender.Sent);
            Assert.Contains(string.Join('\n', "🌸 Đơn hàng mới", s.Order.OrderCode, "Tổng tiền: 1.280.000 ₫", "Trạng thái: Chờ xác nhận",
                "Thanh toán: Chờ thanh toán", $"https://shop.example.invalid/admin/orders/{s.Order.Id:D}"), s.Notifier.Sent);
            Assert.Contains(string.Join('\n', "📦 Sắp hết hàng", "Rose", "Còn lại: 0",
                $"https://shop.example.invalid/admin/products/{s.ProductId:D}"), s.Notifier.Sent);
            Assert.All(s.Notifier.Sent, text =>
            {
                foreach (var secret in new[] { s.Order.RecipientPhone, s.Order.RecipientName, s.Order.ShippingAddressLine, s.Customer.Email })
                    Assert.DoesNotContain(secret, text);
            });

            // A group that refuses the bot stops neither mails nor later tries.
            s.Notifier.Failure = new HttpRequestException("text", null, System.Net.HttpStatusCode.Forbidden);
            var refused = await QueueAsync(s, OutboxMessageKind.ShopOrderPlaced);
            await QueueAsync(s, OutboxMessageKind.OrderPlaced);
            await RunAsync(s);
            Assert.Equal((OutboxMessageStatus.Pending, "HTTP_403"), await ResultAsync(s, refused));
            Assert.Single(s.Sender.Sent);
        });
    }

    [Fact]
    public async Task Telegram_ShouldPostPlainTextAndReportRefusal()
    {
        var handler = new FakeTelegram();
        using var notifier = new TelegramNotifier(new TelegramSettings("1:test-only", "-1001"), handler);
        await notifier.SendAsync("Đơn <b>mới</b>");
        Assert.Equal("https://api.telegram.org/bot1:test-only/sendMessage", handler.Address);
        using var body = System.Text.Json.JsonDocument.Parse(handler.Body!);
        Assert.Equal(("-1001", "Đơn <b>mới</b>"), (body.RootElement.GetProperty("chat_id").GetString(), body.RootElement.GetProperty("text").GetString()));
        Assert.False(body.RootElement.TryGetProperty("parse_mode", out _));
        handler.Status = System.Net.HttpStatusCode.TooManyRequests;
        var refused = await Assert.ThrowsAsync<HttpRequestException>(() => notifier.SendAsync("again"));
        Assert.DoesNotContain("test-only", refused.ToString());
    }

    [Theory]
    [InlineData("qa.an@flowershop.example")]
    [InlineData("not an address")]
    public async Task SampleAddresses_ShouldNeverReachTheMailServer(string address)
    {
        var sender = new SmtpEmailSender(new EmailSettings("smtp.example.invalid", 587, "user", "password", "shop@example.invalid"));
        var refused = await Assert.ThrowsAsync<MessageRejectedException>(
            () => sender.SendAsync(new EmailMessage(address, "An", "Subject", "Text", "<p>Text</p>")));
        Assert.Equal("ADDRESS_NOT_USABLE", refused.Message);
    }

    private static async Task RunAsync(State s)
    {
        using var scope = s.Host.Services.CreateScope();
        await scope.ServiceProvider.GetRequiredService<IOutboxDispatcher>().RunAsync();
    }

    private static async Task<Guid> QueueAsync(State s, OutboxMessageKind kind, Guid? subject = null, DateTime? created = null)
    {
        var time = created ?? DateTime.UtcNow.AddSeconds(-1);
        var message = new OutboxMessage { Kind = kind, SubjectId = subject ?? s.Order.Id, CreatedAt = time, NextAttemptAt = time };
        s.Db.Add(message);
        await s.Db.SaveChangesAsync();
        return message.Id;
    }

    private static Task<OutboxMessage> GetAsync(State s, Guid id) => s.Db.OutboxMessages.AsNoTracking().SingleAsync(x => x.Id == id);

    private static async Task<(OutboxMessageStatus Status, string? Error)> ResultAsync(State s, Guid id)
    {
        var message = await GetAsync(s, id);
        return (message.Status, message.LastError);
    }

    private static async Task WithDatabaseAsync(Func<State, Task> action)
    {
        var connection = Environment.GetEnvironmentVariable("FLOWERSHOP_TEST_CONNECTION_STRING")
            ?? throw new InvalidOperationException("Missing FLOWERSHOP_TEST_CONNECTION_STRING.");
        using var factory = new TestApiFactory(connection);
        var sender = new FakeSender();
        var notifier = new FakeNotifier();
        using var host = factory.WithWebHostBuilder(builder => builder.ConfigureTestServices(services => services
            .AddSingleton<IEmailSender>(sender).AddSingleton<IShopNotifier>(notifier).AddSingleton(new ShopSite(new Uri("https://shop.example.invalid")))));
        using var scope = host.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<FlowerShopDbContext>();
        // Other tests leave messages behind, and this test sends everything that waits.
        await db.OutboxMessages.ExecuteDeleteAsync();
        var customer = new User { FullName = "Outbox Test", Email = $"outbox-{Guid.NewGuid():N}@example.invalid", PasswordHash = "not-used-for-login" };
        var category = new Category { Name = "Outbox", Slug = $"outbox-cat-{Guid.NewGuid():N}" };
        var product = new Product { CategoryId = category.Id, Name = "Rose", Slug = $"outbox-{Guid.NewGuid():N}", Price = 625000m };
        var order = new Order
        {
            OrderCode = $"OB-{Guid.NewGuid():N}", UserId = customer.Id, RecipientName = "Customer", RecipientPhone = "0911222333",
            ShippingAddressLine = "Test Street", ShippingWard = "Ward", ShippingDistrict = "District", ShippingProvince = "Da Nang",
            ShippingCountryCode = "VN", Subtotal = 1250000m, ShippingFee = 30000m, TotalAmount = 1280000m
        };
        try
        {
            db.AddRange(customer, category, product, order,
                new OrderItem { OrderId = order.Id, ProductId = product.Id, ProductName = "Hoa <b>hồng</b>", UnitPrice = 625000m, Quantity = 2 },
                new Payment { OrderId = order.Id, Method = PaymentMethod.BankTransfer, Amount = 1280000m,
                    ExpiresAt = new DateTime(2026, 12, 20, 10, 15, 0, DateTimeKind.Utc) });
            await db.SaveChangesAsync();
            db.ChangeTracker.Clear();
            await action(new State(host, db, sender, notifier, customer, order, product.Id));
        }
        finally
        {
            db.ChangeTracker.Clear();
            await db.OutboxMessages.ExecuteDeleteAsync();
            await db.Payments.Where(x => x.OrderId == order.Id).ExecuteDeleteAsync();
            await db.OrderItems.Where(x => x.OrderId == order.Id).ExecuteDeleteAsync();
            await db.Orders.Where(x => x.Id == order.Id).ExecuteDeleteAsync();
            await db.Products.Where(x => x.Id == product.Id).ExecuteDeleteAsync();
            await db.Categories.Where(x => x.Id == category.Id).ExecuteDeleteAsync();
            await db.Users.Where(x => x.Id == customer.Id).ExecuteDeleteAsync();
        }
    }

    private sealed class FakeSender : IEmailSender
    {
        public ConcurrentBag<EmailMessage> Sent { get; } = [];
        public Exception? Failure { get; set; }

        public Task SendAsync(EmailMessage message, CancellationToken cancellationToken = default)
        {
            if (Failure is not null) throw Failure;
            Sent.Add(message);
            return Task.CompletedTask;
        }
    }

    private sealed class FakeNotifier : IShopNotifier
    {
        public ConcurrentBag<string> Sent { get; } = [];
        public Exception? Failure { get; set; }

        public Task SendAsync(string text, CancellationToken cancellationToken = default)
        {
            if (Failure is not null) throw Failure;
            Sent.Add(text);
            return Task.CompletedTask;
        }
    }

    private sealed class FakeTelegram : HttpMessageHandler
    {
        public string? Address { get; private set; }
        public string? Body { get; private set; }
        public System.Net.HttpStatusCode Status { get; set; } = System.Net.HttpStatusCode.OK;

        protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
        {
            Address = request.RequestUri!.AbsoluteUri;
            Body = await request.Content!.ReadAsStringAsync(cancellationToken);
            return new HttpResponseMessage(Status);
        }
    }

    private sealed record State(WebApplicationFactory<FlowerShop.API.Program> Host, FlowerShopDbContext Db, FakeSender Sender,
        FakeNotifier Notifier, User Customer, Order Order, Guid ProductId);
}
