using System.Collections.Concurrent;
using System.Net;
using System.Security.Cryptography;
using System.Text;
using FlowerShop.Application.Common.Exceptions;
using FlowerShop.Application.Common.Payments;
using FlowerShop.Application.DTOs.Orders;
using FlowerShop.Application.Interfaces.Queries;
using FlowerShop.Application.Interfaces.Services;
using FlowerShop.Domain.Common;
using FlowerShop.Domain.Entities;
using FlowerShop.Domain.Enums;
using FlowerShop.Domain.Interfaces;
using FlowerShop.Infrastructure.Data;
using FlowerShop.Infrastructure.Payments;
using FlowerShop.IntegrationTests.Helpers;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.Logging.Abstractions;
using Xunit;

namespace FlowerShop.IntegrationTests.Application;

public sealed class OnlinePaymentLifecycleTests
{
    private const decimal Total = 300000m;

    [Fact]
    public async Task PaidOrder_ShouldBePreparedAndDeliveredWithoutCashCollection()
    {
        await WithDatabaseAsync(async s =>
        {
            var checkout = await CheckoutAsync(s);
            Assert.Equal((PaymentMethod.BankTransfer, PaymentStatus.Pending), (checkout.PaymentMethod, checkout.PaymentStatus));
            var payment = await PaymentAsync(s, checkout.OrderId);
            Assert.Equal(checkout.CreatedAt.AddMinutes(15), payment.ExpiresAt!.Value, TimeSpan.FromMilliseconds(2));
            Assert.Equal(8, await StockAsync(s));

            await ExpectConflictAsync("ONLINE_PAYMENT_NOT_RECEIVED", () => MoveAsync(s, checkout.OrderId, OrderStatus.Confirmed));
            var reference = await AddAttemptAsync(s, payment.Id);
            Assert.Equal(OnlinePaymentResult.Paid, await RecordAsync(s, reference));
            // The gateway repeats its message until it gets an answer.
            Assert.Equal(OnlinePaymentResult.AlreadyRecorded, await RecordAsync(s, reference));
            Assert.Equal(OnlinePaymentResult.Unknown, await RecordAsync(s, reference + 1));

            payment = await PaymentAsync(s, checkout.OrderId);
            Assert.Equal((PaymentStatus.Paid, "TX-1"), (payment.Status, payment.ProviderTransactionId));
            Assert.NotNull(payment.PaidAt);
            Assert.Equal(1, await EventsAsync(s, checkout.OrderId, NotificationEventKind.PaymentReceived));

            await MoveAsync(s, checkout.OrderId, OrderStatus.Confirmed);
            await MoveAsync(s, checkout.OrderId, OrderStatus.Preparing);
            await MoveAsync(s, checkout.OrderId, OrderStatus.Shipping);
            await ExpectConflictAsync("COD_PAYMENT_NOT_SETTLEABLE", () => RunAsync<ICodPaymentSettlementService, CodPaymentSettlementResultDto>(
                s, x => x.ConfirmCollectedAsync(s.Admin.Id, checkout.OrderId)));
            await MoveAsync(s, checkout.OrderId, OrderStatus.Delivered);
            Assert.Equal(8, await StockAsync(s));
            // Confirming and preparing are shown on the website only.
            await ExpectMessagesAsync(s, checkout.OrderId, OutboxMessageKind.OrderPlaced, OutboxMessageKind.PaymentReceived,
                OutboxMessageKind.OrderShipping, OutboxMessageKind.OrderDelivered,
                OutboxMessageKind.ShopOrderPlaced, OutboxMessageKind.ShopPaymentReceived);
            await ExpectMessagesAsync(s, s.Product.Id);
        });
    }

    [Theory]
    [InlineData(true)]
    [InlineData(false)]
    public async Task CancelledOrder_ShouldReturnStockAndWaitForRefund(bool paidBeforeCancel)
    {
        await WithDatabaseAsync(async s =>
        {
            var orderId = (await CheckoutAsync(s)).OrderId;
            var reference = await AddAttemptAsync(s, (await PaymentAsync(s, orderId)).Id);
            if (paidBeforeCancel) await RecordAsync(s, reference);
            await CancelAsync(s, orderId);
            Assert.Equal(10, await StockAsync(s));
            if (!paidBeforeCancel)
            {
                Assert.Equal(PaymentStatus.Cancelled, (await PaymentAsync(s, orderId)).Status);
                // Late money must not reopen the order.
                Assert.Equal(OnlinePaymentResult.RefundRequired, await RecordAsync(s, reference));
            }
            var payment = await PaymentAsync(s, orderId);
            Assert.Equal(PaymentStatus.RefundPending, payment.Status);
            Assert.NotNull(payment.PaidAt);
            Assert.Equal(OrderStatus.Cancelled, await s.Db.Orders.Where(x => x.Id == orderId).Select(x => x.Status).SingleAsync());
            Assert.Equal(1, await EventsAsync(s, orderId, NotificationEventKind.RefundPending));
            Assert.Equal(10, await StockAsync(s));
            Assert.Equal([OutboxMessageKind.ShopOrderCancelled, OutboxMessageKind.ShopRefundNeeded],
                (await MessagesAsync(s, orderId)).Where(x => x > OutboxMessageKind.ShopPaymentReceived));
        });
    }

    [Theory]
    [InlineData(8, false)]
    [InlineData(7, true)]
    [InlineData(5, false)]
    public async Task Checkout_ShouldTellTheShopOnceWhenStockBecomesLow(int stock, bool expected)
    {
        await WithDatabaseAsync(async s =>
        {
            await s.Db.Products.Where(x => x.Id == s.Product.Id)
                .ExecuteUpdateAsync(p => p.SetProperty(x => x.StockQuantity, stock));
            await CheckoutAsync(s);
            await ExpectMessagesAsync(s, s.Product.Id, expected ? [OutboxMessageKind.ShopLowStock] : []);
        });
    }

    [Fact]
    public async Task WrongAmount_ShouldNotPayTheOrderButShouldBeRefundedOnCancel()
    {
        await WithDatabaseAsync(async s =>
        {
            var orderId = (await CheckoutAsync(s)).OrderId;
            var reference = await AddAttemptAsync(s, (await PaymentAsync(s, orderId)).Id);
            Assert.Equal(OnlinePaymentResult.AmountMismatch, await RecordAsync(s, reference, Total - 1000m));
            var payment = await PaymentAsync(s, orderId);
            Assert.Equal((PaymentStatus.Pending, "AMOUNT_MISMATCH"), (payment.Status, payment.FailureReason));
            Assert.Contains(OutboxMessageKind.ShopRefundNeeded, await MessagesAsync(s, orderId));
            await ExpectConflictAsync("ONLINE_PAYMENT_NOT_RECEIVED", () => MoveAsync(s, orderId, OrderStatus.Confirmed));
            await CancelAsync(s, orderId);
            Assert.Equal(PaymentStatus.RefundPending, (await PaymentAsync(s, orderId)).Status);
        });
    }

    [Fact]
    public async Task PaymentAndCancellationAtTheSameTime_ShouldNeverLoseTheMoney()
    {
        await WithDatabaseAsync(async s =>
        {
            var orderId = (await CheckoutAsync(s)).OrderId;
            var reference = await AddAttemptAsync(s, (await PaymentAsync(s, orderId)).Id);
            await Task.WhenAll(CancelAsync(s, orderId), RecordAsync(s, reference), RecordAsync(s, reference));
            Assert.Equal(PaymentStatus.RefundPending, (await PaymentAsync(s, orderId)).Status);
            Assert.Equal(10, await StockAsync(s));
            Assert.Equal(1, await EventsAsync(s, orderId, NotificationEventKind.RefundPending));
        });
    }

    [Fact]
    public async Task Checkout_ShouldRefuseOnlineOrdersWithoutGateway()
    {
        await WithDatabaseAsync(async s =>
        {
            await ExpectConflictAsync("ONLINE_PAYMENT_NOT_ENABLED", () => CheckoutAsync(s));
            Assert.Equal(10, await StockAsync(s));
        }, enabled: false);
    }

    [Fact]
    public async Task Link_ShouldBeReusedUntilTheGatewayClosesIt()
    {
        await WithDatabaseAsync(async s =>
        {
            var orderId = (await CheckoutAsync(s)).OrderId;
            var first = await OpenAsync(s, orderId);
            Assert.Equal(first, await OpenAsync(s, orderId));
            Assert.Equal(DateTimeKind.Utc, first.ExpiresAtUtc.Kind);
            var reference = Assert.Single(s.Gateway.Links).Key;

            // The customer pressed "cancel" on the gateway page and tries again.
            s.Gateway.Links[reference] = new(GatewayLinkStatus.Closed, 0m, null);
            Assert.NotEqual(first.CheckoutUrl, (await OpenAsync(s, orderId)).CheckoutUrl);
            Assert.Equal(2, s.Gateway.Links.Count);

            var other = await Assert.ThrowsAsync<BusinessException>(() => RunAsync<IOnlinePaymentService, PaymentLinkDto>(
                s, x => x.OpenLinkAsync(s.Admin.Id, orderId)));
            Assert.Equal("ORDER_NOT_FOUND", other.Message);

            await s.Db.Payments.Where(x => x.OrderId == orderId)
                .ExecuteUpdateAsync(p => p.SetProperty(x => x.ExpiresAt, DateTime.UtcNow.AddSeconds(-1)));
            await ExpectConflictAsync("ONLINE_PAYMENT_EXPIRED", () => OpenAsync(s, orderId));
        });
    }

    [Fact]
    public async Task LostLink_ShouldBeReplacedWithoutTwoUsableLinks()
    {
        await WithDatabaseAsync(async s =>
        {
            var orderId = (await CheckoutAsync(s)).OrderId;
            s.Gateway.LoseNextAnswer = true;
            await Assert.ThrowsAsync<PaymentGatewayException>(() => OpenAsync(s, orderId));
            var lost = Assert.Single(s.Gateway.Links).Key;
            // Another request could still be waiting for the gateway.
            await ExpectConflictAsync("PAYMENT_LINK_BUSY", () => OpenAsync(s, orderId));
            await s.Db.PaymentAttempts.Where(x => x.Reference == lost)
                .ExecuteUpdateAsync(p => p.SetProperty(x => x.CreatedAt, DateTime.UtcNow.AddMinutes(-2)));
            await OpenAsync(s, orderId);
            Assert.Equal(GatewayLinkStatus.Closed, s.Gateway.Links[lost].Status);
            Assert.Single(s.Gateway.Links.Values, x => x.Status == GatewayLinkStatus.Open);
        });
    }

    [Fact]
    public async Task Refresh_ShouldFindMoneyWithoutTheGatewayMessage()
    {
        await WithDatabaseAsync(async s =>
        {
            var orderId = (await CheckoutAsync(s)).OrderId;
            Task<PaymentStateDto> RefreshAsync() => RunAsync<IOnlinePaymentService, PaymentStateDto>(
                s, x => x.RefreshAsync(s.Customer.Id, orderId));
            Assert.Equal(PaymentStatus.Pending, (await RefreshAsync()).PaymentStatus);
            await OpenAsync(s, orderId);
            var reference = Assert.Single(s.Gateway.Links).Key;

            // Two transfers: the first one is too small.
            s.Gateway.Links[reference] = new(GatewayLinkStatus.Open, 1000m, "TX-A");
            Assert.Equal(PaymentStatus.Pending, (await RefreshAsync()).PaymentStatus);
            Assert.Equal("AMOUNT_MISMATCH", (await PaymentAsync(s, orderId)).FailureReason);
            s.Gateway.Links[reference] = new(GatewayLinkStatus.Paid, Total, "TX-B");
            Assert.Equal(PaymentStatus.Paid, (await RefreshAsync()).PaymentStatus);
            Assert.Null((await PaymentAsync(s, orderId)).FailureReason);
            await ExpectConflictAsync("ONLINE_PAYMENT_ALREADY_RECEIVED", () => OpenAsync(s, orderId));
        });
    }

    [Fact]
    public async Task WebhookHttp_ShouldAcceptOnlySignedMessagesAndRecordOnce()
    {
        await WithDatabaseAsync(async s =>
        {
            var orderId = (await CheckoutAsync(s)).OrderId;
            await OpenAsync(s, orderId);
            var reference = Assert.Single(s.Gateway.Links).Key;
            s.Gateway.Links[reference] = new(GatewayLinkStatus.Paid, Total, "TX-W");
            using var client = s.Host.CreateClient(new WebApplicationFactoryClientOptions { BaseAddress = new Uri("https://localhost") });
            async Task ExpectAsync(string body, HttpStatusCode status)
            {
                using var content = new StringContent(body, Encoding.UTF8, "application/json");
                using var response = await client.PostAsync("/api/payments/payos/webhook", content);
                Assert.Equal(status, response.StatusCode);
            }

            await ExpectAsync("forged " + reference, HttpStatusCode.BadRequest);
            Assert.Equal(PaymentStatus.Pending, (await PaymentAsync(s, orderId)).Status);
            await ExpectAsync("signed 123", HttpStatusCode.NoContent);
            await ExpectAsync("signed " + reference, HttpStatusCode.NoContent);
            await ExpectAsync("signed " + reference, HttpStatusCode.NoContent);
            Assert.Equal(PaymentStatus.Paid, (await PaymentAsync(s, orderId)).Status);
            Assert.Equal(1, await EventsAsync(s, orderId, NotificationEventKind.PaymentReceived));
        });
    }

    [Fact]
    public async Task PayOSGateway_ShouldVerifyTheSignatureOfTheExactMessage()
    {
        // Values invented for this test; nothing is sent to payOS.
        using var gateway = new PayOSGateway(new PayOSSettings("client", "key", "checksum",
            new Uri("https://api.example.invalid"), new Uri("https://shop.example.invalid")), NullLogger<PayOSGateway>.Instance);
        const string data = """
            {"accountNumber":"12345678","amount":300000,"code":"00","currency":"VND","desc":"success","description":"FS0000123","orderCode":123,"paymentLinkId":"link","reference":"TX","transactionDateTime":"2026-12-20 18:25:00"}
            """;
        // payOS signs "key=value" pairs in alphabetical order.
        const string signed = "accountNumber=12345678&amount=300000&code=00&currency=VND&desc=success&description=FS0000123" +
            "&orderCode=123&paymentLinkId=link&reference=TX&transactionDateTime=2026-12-20 18:25:00";
        var signature = Convert.ToHexStringLower(HMACSHA256.HashData(Encoding.UTF8.GetBytes("checksum"), Encoding.UTF8.GetBytes(signed)));
        string Body(string content) => $$"""{"code":"00","desc":"success","success":true,"data":{{content}},"signature":"{{signature}}"}""";

        Assert.Equal(123, await gateway.ReadWebhookReferenceAsync(Body(data)));
        Assert.Null(await gateway.ReadWebhookReferenceAsync(Body(data.Replace("300000", "300001"))));
        Assert.Null(await gateway.ReadWebhookReferenceAsync("{}"));
        Assert.Null(await gateway.ReadWebhookReferenceAsync("not json"));
    }

    [Fact]
    public async Task Reconciliation_ShouldCancelUnpaidOrdersAndReturnTheStock()
    {
        await WithDatabaseAsync(async s =>
        {
            var orderId = (await CheckoutAsync(s)).OrderId;
            await OpenAsync(s, orderId);
            await ReconcileAsync(s);
            Assert.Equal(8, await StockAsync(s));

            await ExpireAsync(s, orderId, TimeSpan.FromMinutes(5));
            // Without an answer nobody knows whether the customer paid.
            s.Gateway.IsDown = true;
            await ReconcileAsync(s);
            Assert.Equal(OrderStatus.Pending, await OrderStatusAsync(s, orderId));
            s.Gateway.IsDown = false;
            await ReconcileAsync(s);
            await ReconcileAsync(s);
            Assert.Equal(OrderStatus.Cancelled, await OrderStatusAsync(s, orderId));
            Assert.Equal(PaymentStatus.Cancelled, (await PaymentAsync(s, orderId)).Status);
            Assert.Equal(10, await StockAsync(s));
            Assert.Equal(GatewayLinkStatus.Closed, Assert.Single(s.Gateway.Links).Value.Status);
            Assert.Equal(1, await EventsAsync(s, orderId, NotificationEventKind.OrderCancelled));
            Assert.Equal(1, await EventsAsync(s, orderId, NotificationEventKind.PaymentFailed));
        });
    }

    [Fact]
    public async Task Reconciliation_ShouldKeepAnOrderWhosePaymentMessageWasLost()
    {
        await WithDatabaseAsync(async s =>
        {
            var orderId = (await CheckoutAsync(s)).OrderId;
            await OpenAsync(s, orderId);
            s.Gateway.Links[s.Gateway.Links.Keys.Single()] = new(GatewayLinkStatus.Paid, Total, "TX-LOST");
            await ExpireAsync(s, orderId, TimeSpan.FromMinutes(5));
            await ReconcileAsync(s);
            Assert.Equal(PaymentStatus.Paid, (await PaymentAsync(s, orderId)).Status);
            Assert.Equal(OrderStatus.Pending, await OrderStatusAsync(s, orderId));
            Assert.Equal(8, await StockAsync(s));
        });
    }

    [Fact]
    public async Task GatewayOutage_ShouldNotHoldStockForeverNorLoseLateMoney()
    {
        await WithDatabaseAsync(async s =>
        {
            var orderId = (await CheckoutAsync(s)).OrderId;
            await OpenAsync(s, orderId);
            await ExpireAsync(s, orderId, TimeSpan.FromHours(2));
            s.Gateway.IsDown = true;
            await ReconcileAsync(s);
            Assert.Equal(OrderStatus.Cancelled, await OrderStatusAsync(s, orderId));
            Assert.Equal(10, await StockAsync(s));

            s.Gateway.Links[s.Gateway.Links.Keys.Single()] = new(GatewayLinkStatus.Paid, Total, "TX-LATE");
            s.Gateway.IsDown = false;
            await ReconcileAsync(s);
            Assert.Equal(PaymentStatus.RefundPending, (await PaymentAsync(s, orderId)).Status);
            Assert.Equal(OrderStatus.Cancelled, await OrderStatusAsync(s, orderId));
            Assert.Equal(10, await StockAsync(s));
        });
    }

    [Fact]
    public async Task ExpiryAndPaymentAtTheSameTime_ShouldEndInOneConsistentState()
    {
        await WithDatabaseAsync(async s =>
        {
            var orderId = (await CheckoutAsync(s)).OrderId;
            var reference = await AddAttemptAsync(s, (await PaymentAsync(s, orderId)).Id);
            await ExpireAsync(s, orderId, TimeSpan.FromMinutes(5));
            await Task.WhenAll(ReconcileAsync(s), RecordAsync(s, reference), ReconcileAsync(s));
            var state = ((await PaymentAsync(s, orderId)).Status, await OrderStatusAsync(s, orderId), await StockAsync(s));
            Assert.Contains(state, new[]
            {
                (PaymentStatus.Paid, OrderStatus.Pending, 8),
                (PaymentStatus.RefundPending, OrderStatus.Cancelled, 10)
            });
        });
    }

    [Fact]
    public async Task Refund_ShouldBeFoundAndConfirmedOnce()
    {
        await WithDatabaseAsync(async s =>
        {
            var orderId = (await CheckoutAsync(s)).OrderId;
            Task<PaymentStateDto> RefundAsync(Guid admin, string code) => RunAsync<IPaymentRefundService, PaymentStateDto>(
                s, x => x.ConfirmAsync(admin, orderId, code));
            Task<AdminOrderPageDto> WaitingAsync() => RunAsync<IAdminOrderQueryService, AdminOrderPageDto>(
                s, x => x.GetPageAsync(s.Admin.Id, paymentStatus: PaymentStatus.RefundPending, customerUserId: s.Customer.Id));
            var reference = await AddAttemptAsync(s, (await PaymentAsync(s, orderId)).Id);
            await RecordAsync(s, reference);
            await ExpectConflictAsync("PAYMENT_NOT_REFUNDABLE", () => RefundAsync(s.Admin.Id, "FT-1"));
            Assert.Empty((await WaitingAsync()).Items);
            await CancelAsync(s, orderId);
            Assert.Equal(orderId, Assert.Single((await WaitingAsync()).Items).OrderId);

            var access = await Assert.ThrowsAsync<BusinessException>(() => RefundAsync(s.Customer.Id, "FT-1"));
            Assert.Equal("ADMIN_ACCESS_REQUIRED", access.Message);
            await Task.WhenAll(RefundAsync(s.Admin.Id, " FT-1 "), RefundAsync(s.Admin.Id, "FT-1"));
            await ExpectConflictAsync("PAYMENT_NOT_REFUNDABLE", () => RefundAsync(s.Admin.Id, "FT-2"));
            Assert.Equal(1, await EventsAsync(s, orderId, NotificationEventKind.PaymentRefunded));

            var detail = await RunAsync<IAdminOrderQueryService, AdminOrderDetailDto>(
                s, x => x.GetDetailAsync(s.Admin.Id, orderId));
            Assert.Equal(Total, detail.OnlineReceivedAmount);
            var payment = Assert.Single(detail.Order.Payments);
            Assert.Equal((PaymentStatus.Refunded, "FT-1"), (payment.Status, payment.RefundReference));
            Assert.NotNull(payment.RefundedAt);
        });
    }

    private static Task ReconcileAsync(State s) => RunAsync<IPaymentReconciliationService, bool>(s, async x =>
    {
        await x.RunAsync();
        return true;
    });

    private static async Task ExpireAsync(State s, Guid orderId, TimeSpan ago)
    {
        await s.Db.Payments.Where(x => x.OrderId == orderId)
            .ExecuteUpdateAsync(p => p.SetProperty(x => x.ExpiresAt, DateTime.UtcNow - ago));
        await s.Db.PaymentAttempts.Where(x => x.Payment.OrderId == orderId)
            .ExecuteUpdateAsync(p => p.SetProperty(x => x.CreatedAt, DateTime.UtcNow - ago));
    }

    private static Task<OrderStatus> OrderStatusAsync(State s, Guid orderId) =>
        s.Db.Orders.Where(x => x.Id == orderId).Select(x => x.Status).SingleAsync();

    private static Task<PaymentLinkDto> OpenAsync(State s, Guid orderId) =>
        RunAsync<IOnlinePaymentService, PaymentLinkDto>(s, x => x.OpenLinkAsync(s.Customer.Id, orderId));

    private static async Task<TResult> RunAsync<TService, TResult>(State s, Func<TService, Task<TResult>> action)
        where TService : notnull
    {
        using var scope = s.Host.Services.CreateScope();
        return await action(scope.ServiceProvider.GetRequiredService<TService>());
    }

    private static Task<CheckoutResultDto> CheckoutAsync(State s) => RunAsync<ICheckoutService, CheckoutResultDto>(s,
        x => x.CheckoutAsync(s.Customer.Id, new CheckoutRequestDto
        {
            CheckoutRequestId = Guid.NewGuid(), ShippingAddressId = s.Address.Id, PaymentMethod = PaymentMethod.BankTransfer
        }));
    private static Task<OrderStatusUpdateResultDto> MoveAsync(State s, Guid orderId, OrderStatus status) =>
        RunAsync<IAdminOrderStatusService, OrderStatusUpdateResultDto>(s, x => x.UpdateStatusAsync(s.Admin.Id, orderId, status));
    private static Task<OrderStatusUpdateResultDto> CancelAsync(State s, Guid orderId) =>
        RunAsync<IOrderCancellationService, OrderStatusUpdateResultDto>(s, x => x.CancelByCustomerAsync(s.Customer.Id, orderId));
    private static Task<OnlinePaymentResult> RecordAsync(State s, long reference, decimal amount = Total) =>
        RunAsync<IOnlinePaymentSettlementService, OnlinePaymentResult>(s, x => x.RecordReceivedAsync(reference, amount, "TX-1"));

    private static async Task ExpectConflictAsync<T>(string code, Func<Task<T>> action)
    {
        var ex = await Assert.ThrowsAsync<BusinessException>(async () => { await action(); });
        Assert.Equal((code, BusinessErrorType.Conflict), (ex.Message, ex.ErrorType));
    }

    private static async Task<long> AddAttemptAsync(State s, Guid paymentId)
    {
        var attempt = new PaymentAttempt { PaymentId = paymentId, Reference = Random.Shared.NextInt64(1, 1L << 52), Amount = Total };
        s.Db.PaymentAttempts.Add(attempt);
        await s.Db.SaveChangesAsync();
        s.Db.ChangeTracker.Clear();
        return attempt.Reference;
    }

    private static Task<Payment> PaymentAsync(State s, Guid orderId) =>
        s.Db.Payments.AsNoTracking().SingleAsync(x => x.OrderId == orderId);
    private static Task<int> StockAsync(State s) =>
        s.Db.Products.Where(x => x.Id == s.Product.Id).Select(x => x.StockQuantity).SingleAsync();
    private static Task<OutboxMessageKind[]> MessagesAsync(State s, Guid subjectId) =>
        s.Db.OutboxMessages.Where(x => x.SubjectId == subjectId).OrderBy(x => x.Kind).Select(x => x.Kind).ToArrayAsync();
    private static async Task ExpectMessagesAsync(State s, Guid subjectId, params OutboxMessageKind[] expected) =>
        Assert.Equal(expected, await MessagesAsync(s, subjectId));
    private static Task<int> EventsAsync(State s, Guid orderId, NotificationEventKind kind) =>
        s.Db.Notifications.CountAsync(x => x.OrderId == orderId && x.EventKind == kind);

    private static async Task WithDatabaseAsync(Func<State, Task> action, bool enabled = true)
    {
        var connection = Environment.GetEnvironmentVariable("FLOWERSHOP_TEST_CONNECTION_STRING")
            ?? throw new InvalidOperationException("Missing FLOWERSHOP_TEST_CONNECTION_STRING.");
        using var factory = new TestApiFactory(connection);
        var gateway = new FakeGateway();
        using var host = factory.WithWebHostBuilder(builder => builder.ConfigureTestServices(services => services
            .AddSingleton<IPaymentGateway>(gateway)
            .Replace(ServiceDescriptor.Singleton(new OnlinePaymentSettings(enabled, OnlinePaymentSettings.DefaultHoldTime)))));
        using var scope = host.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<FlowerShopDbContext>();
        User NewUser(UserRole role) => new()
        {
            FullName = "Online Payment Test", Email = $"op-{Guid.NewGuid():N}@example.invalid",
            PasswordHash = "not-used-for-login", IsActive = true, Role = role
        };
        var customer = NewUser(UserRole.Customer);
        var admin = NewUser(UserRole.Admin);
        var category = new Category { Name = "Online Payment", Slug = $"op-cat-{Guid.NewGuid():N}" };
        var product = new Product { CategoryId = category.Id, Name = "Rose", Slug = $"op-product-{Guid.NewGuid():N}",
            Price = Total / 2, StockQuantity = 10, IsActive = true };
        var cart = new Cart { UserId = customer.Id };
        var address = new UserAddress { UserId = customer.Id, RecipientName = "Customer", RecipientPhone = "0900000000",
            AddressLine = "Test Street", Ward = "Ward", District = "District", Province = "Da Nang", CountryCode = "VN", IsDefault = true };
        try
        {
            db.AddRange(customer, admin, category, product, cart, address,
                new CartItem { CartId = cart.Id, ProductId = product.Id, Quantity = 2 });
            await db.SaveChangesAsync();
            db.ChangeTracker.Clear();
            await action(new State(host, db, gateway, customer, admin, product, address));
        }
        finally
        {
            db.ChangeTracker.Clear();
            var orderIds = await db.Orders.Where(x => x.UserId == customer.Id).Select(x => x.Id).ToArrayAsync();
            await db.PaymentAttempts.Where(x => orderIds.Contains(x.Payment.OrderId)).ExecuteDeleteAsync();
            await db.Payments.Where(x => orderIds.Contains(x.OrderId)).ExecuteDeleteAsync();
            await db.OrderItems.Where(x => orderIds.Contains(x.OrderId)).ExecuteDeleteAsync();
            await db.Notifications.Where(x => x.UserId == customer.Id).ExecuteDeleteAsync();
            await db.Orders.Where(x => orderIds.Contains(x.Id)).ExecuteDeleteAsync();
            await db.OutboxMessages.Where(x => orderIds.Contains(x.SubjectId) || x.SubjectId == product.Id).ExecuteDeleteAsync();
            await db.CartItems.Where(x => x.CartId == cart.Id).ExecuteDeleteAsync();
            await db.Carts.Where(x => x.Id == cart.Id).ExecuteDeleteAsync();
            await db.UserAddresses.Where(x => x.UserId == customer.Id).ExecuteDeleteAsync();
            await db.Products.Where(x => x.Id == product.Id).ExecuteDeleteAsync();
            await db.Categories.Where(x => x.Id == category.Id).ExecuteDeleteAsync();
            await db.Users.Where(x => x.Id == customer.Id || x.Id == admin.Id).ExecuteDeleteAsync();
        }
    }

    private sealed class FakeGateway : IPaymentGateway
    {
        public ConcurrentDictionary<long, GatewayLinkState> Links { get; } = new();
        public bool LoseNextAnswer { get; set; }
        public bool IsDown { get; set; }

        public Task<string> CreateLinkAsync(long reference, Guid orderId, decimal amount, DateTime expiresAtUtc,
            CancellationToken cancellationToken = default)
        {
            Assert.True(Links.TryAdd(reference, new(GatewayLinkStatus.Open, 0m, null)));
            if (!LoseNextAnswer) return Task.FromResult($"https://pay.example.invalid/{reference}");
            LoseNextAnswer = false;
            throw new PaymentGatewayException(new TimeoutException());
        }

        public Task<GatewayLinkState?> GetStateAsync(long reference, CancellationToken cancellationToken = default)
            => IsDown ? throw new PaymentGatewayException(new TimeoutException()) : Task.FromResult(Links.GetValueOrDefault(reference));

        public Task CancelLinkAsync(long reference, CancellationToken cancellationToken = default)
        {
            Links[reference] = Links[reference] with { Status = GatewayLinkStatus.Closed };
            return Task.CompletedTask;
        }

        public Task<long?> ReadWebhookReferenceAsync(string body) => Task.FromResult(
            body.StartsWith("signed ", StringComparison.Ordinal) ? long.Parse(body[7..]) : (long?)null);
    }

    private sealed record State(WebApplicationFactory<FlowerShop.API.Program> Host, FlowerShopDbContext Db, FakeGateway Gateway,
        User Customer, User Admin, Product Product, UserAddress Address);
}
