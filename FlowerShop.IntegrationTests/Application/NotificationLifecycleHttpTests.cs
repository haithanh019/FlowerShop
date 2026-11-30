using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using FlowerShop.Application.DTOs.Auth;
using FlowerShop.Application.DTOs.Notifications;
using FlowerShop.Application.DTOs.Orders;
using FlowerShop.Domain.Entities;
using FlowerShop.Domain.Enums;
using FlowerShop.Infrastructure.Data;
using FlowerShop.IntegrationTests.Helpers;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Xunit;

namespace FlowerShop.IntegrationTests.Application;

public sealed class NotificationLifecycleHttpTests
{
    private const string Route = "/api/notifications";
    private const string CheckoutRoute = "/api/orders/checkout";
    private const string Password = "TestPassword#2026";

    [Fact]
    public Task DeliveryLifecycle_ShouldExposeOnlyCommittedEventsToOwner() => WithFixtureAsync(async f =>
    {
        var request = Request(f.Alice, f.Voucher.Code);
        Assert.Equal(0, await UnreadAsync(f.Alice.Client));
        var order = await SendAsync<CheckoutResultDto>(f.Alice.Client, HttpMethod.Post, CheckoutRoute, HttpStatusCode.Created, request);
        Assert.False(order.IsReplay);
        var placed = Assert.Single(await EventsAsync(f, f.Alice, order, NotificationEventKind.OrderPlaced));
        Assert.False(placed.IsRead);
        var read = await SendAsync<NotificationDto>(f.Alice.Client, HttpMethod.Patch, ReadUrl(placed.NotificationId));
        Assert.True(read.IsRead);
        Assert.NotNull(read.ReadAtUtc);
        var replay = await SendAsync<CheckoutResultDto>(f.Alice.Client, HttpMethod.Post, CheckoutRoute, HttpStatusCode.OK, request);
        Assert.True(replay.IsReplay);
        Assert.Equal(order.OrderId, replay.OrderId);
        var afterReplay = Assert.Single(await EventsAsync(f, f.Alice, order, NotificationEventKind.OrderPlaced));
        Assert.Equal(read, afterReplay);
        Assert.Equal(0, await UnreadAsync(f.Alice.Client));

        var bobOrder = await SendAsync<CheckoutResultDto>(f.Bob.Client, HttpMethod.Post, CheckoutRoute, HttpStatusCode.Created, Request(f.Bob));
        var bobPlaced = Assert.Single(await EventsAsync(f, f.Bob, bobOrder, NotificationEventKind.OrderPlaced));
        await NotFoundAsync(f.Bob.Client, HttpMethod.Patch, ReadUrl(placed.NotificationId));
        await NotFoundAsync(f.Alice.Client, HttpMethod.Patch, ReadUrl(bobPlaced.NotificationId));
        await ExpectStatusAsync(f.Bob.Client, HttpMethod.Get, $"/api/orders/{order.OrderId:D}", HttpStatusCode.NotFound);
        var detail = await SendAsync<OrderDetailDto>(f.Alice.Client, HttpMethod.Get, $"/api/orders/{order.OrderId:D}");
        Assert.Equal(order.OrderId, detail.OrderId);

        foreach (var status in new[] { OrderStatus.Confirmed, OrderStatus.Preparing, OrderStatus.Shipping })
            await StatusAsync(f, order.OrderId, status);
        NotificationEventKind[] beforePayment = [NotificationEventKind.OrderPlaced, NotificationEventKind.OrderConfirmed,
            NotificationEventKind.OrderPreparing, NotificationEventKind.OrderShipping];
        await EventsAsync(f, f.Alice, order, beforePayment);
        await ExpectStatusAsync(f.Admin, HttpMethod.Patch, StatusUrl(order.OrderId), HttpStatusCode.Conflict, new { status = (int)OrderStatus.Delivered });
        await EventsAsync(f, f.Alice, order, beforePayment);
        Assert.Equal(3, await UnreadAsync(f.Alice.Client));
        await SendAsync<CodPaymentSettlementResultDto>(f.Admin, HttpMethod.Post, CodUrl(order.OrderId));
        await ExpectStatusAsync(f.Admin, HttpMethod.Post, CodUrl(order.OrderId), HttpStatusCode.Conflict);
        await StatusAsync(f, order.OrderId, OrderStatus.Delivered);
        await ExpectStatusAsync(f.Admin, HttpMethod.Patch, StatusUrl(order.OrderId), HttpStatusCode.Conflict, new { status = (int)OrderStatus.Delivered });
        var all = await EventsAsync(f, f.Alice, order, [.. beforePayment, NotificationEventKind.CodPaymentCollected, NotificationEventKind.OrderDelivered]);
        var paymentPage = await SendAsync<NotificationPageDto>(f.Alice.Client, HttpMethod.Get, Route + "?type=2&isRead=false&pageSize=1");
        Assert.Equal(1, paymentPage.TotalCount);
        Assert.Equal(NotificationEventKind.CodPaymentCollected, Assert.Single(paymentPage.Items).EventKind);
        var pageOne = await SendAsync<NotificationPageDto>(f.Alice.Client, HttpMethod.Get, Route + "?page=1&pageSize=3");
        var pageTwo = await SendAsync<NotificationPageDto>(f.Alice.Client, HttpMethod.Get, Route + "?page=2&pageSize=3");
        Assert.Equal(6, pageOne.TotalCount);
        Assert.Equal(2, pageTwo.TotalPages);
        Assert.Equal(all.Select(x => x.NotificationId).ToArray(), pageOne.Items.Concat(pageTwo.Items).Select(x => x.NotificationId).ToArray());
        Assert.Equal(5, await UnreadAsync(f.Alice.Client));
        Assert.Equal(5, await MarkAllAsync(f.Alice.Client));
        Assert.Equal(0, await MarkAllAsync(f.Alice.Client));
        Assert.Equal(0, await UnreadAsync(f.Alice.Client));
        Assert.Equal(1, await UnreadAsync(f.Bob.Client));
        var final = await SendAsync<NotificationPageDto>(f.Alice.Client, HttpMethod.Get, Route + "?isRead=true");
        Assert.Equal(6, final.TotalCount);
        Assert.Equal(read.ReadAtUtc, final.Items.Single(x => x.NotificationId == placed.NotificationId).ReadAtUtc);
        Assert.Equal(OrderStatus.Delivered, await f.Db.Orders.Where(x => x.Id == order.OrderId).Select(x => x.Status).SingleAsync());
        Assert.Equal(PaymentStatus.Paid, await f.Db.Payments.Where(x => x.OrderId == order.OrderId).Select(x => x.Status).SingleAsync());
        Assert.Equal(1, await UsageAsync(f));
        Assert.Equal(8, await StockAsync(f, f.Alice));
        Assert.Equal(8, await StockAsync(f, f.Bob));
    });

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public Task CancellationLifecycle_ShouldRestoreStockAndVoucherAndKeepReadHistory(bool byAdmin) => WithFixtureAsync(async f =>
    {
        var request = Request(f.Alice, f.Voucher.Code);
        var order = await SendAsync<CheckoutResultDto>(f.Alice.Client, HttpMethod.Post, CheckoutRoute, HttpStatusCode.Created, request);
        var placed = Assert.Single(await EventsAsync(f, f.Alice, order, NotificationEventKind.OrderPlaced));
        var read = await SendAsync<NotificationDto>(f.Alice.Client, HttpMethod.Patch, ReadUrl(placed.NotificationId));
        Assert.Equal(1, await UsageAsync(f));
        Assert.Equal(8, await StockAsync(f, f.Alice));
        await ExpectStatusAsync(f.Bob.Client, HttpMethod.Post, $"/api/orders/{order.OrderId:D}/cancel", HttpStatusCode.NotFound);
        await EventsAsync(f, f.Alice, order, NotificationEventKind.OrderPlaced);
        var actor = byAdmin ? f.Admin : f.Alice.Client;
        var cancelUrl = byAdmin ? $"/api/admin/orders/{order.OrderId:D}/cancel" : $"/api/orders/{order.OrderId:D}/cancel";
        await SendAsync<OrderStatusUpdateResultDto>(actor, HttpMethod.Post, cancelUrl);
        await ExpectStatusAsync(actor, HttpMethod.Post, cancelUrl, HttpStatusCode.Conflict);
        var replay = await SendAsync<CheckoutResultDto>(f.Alice.Client, HttpMethod.Post, CheckoutRoute, HttpStatusCode.OK, request);
        Assert.True(replay.IsReplay);
        Assert.Equal(OrderStatus.Cancelled, replay.Status);
        Assert.Equal(order.OrderId, replay.OrderId);
        var events = await EventsAsync(f, f.Alice, order, NotificationEventKind.OrderPlaced, NotificationEventKind.OrderCancelled);
        Assert.Equal(read, events.Single(x => x.EventKind == NotificationEventKind.OrderPlaced));
        Assert.False(events.Single(x => x.EventKind == NotificationEventKind.OrderCancelled).IsRead);
        Assert.Equal(1, await UnreadAsync(f.Alice.Client));
        Assert.Equal(0, await UnreadAsync(f.Bob.Client));
        Assert.Equal(0, await UsageAsync(f));
        Assert.Equal(10, await StockAsync(f, f.Alice));
        Assert.Equal(OrderStatus.Cancelled, await f.Db.Orders.Where(x => x.Id == order.OrderId).Select(x => x.Status).SingleAsync());
        Assert.Equal(PaymentStatus.Cancelled, await f.Db.Payments.Where(x => x.OrderId == order.OrderId).Select(x => x.Status).SingleAsync());
    });

    [Fact]
    public Task ParallelHttpRequests_ShouldPreserveEventUniquenessAndFirstRead() => WithFixtureAsync(async f =>
    {
        var request = Request(f.Alice, f.Voucher.Code);
        // Independent requests have independent server scopes. Start gates are client-side,
        // not proof of simultaneous SQL execution. No timing-based sleep/assertions.
        using var second = Client(f.Factory);
        second.DefaultRequestHeaders.Authorization = f.Alice.Client.DefaultRequestHeaders.Authorization;
        async Task<(HttpStatusCode Status, CheckoutResultDto Result)> CheckoutAsync(HttpClient client)
        {
            using var response = await client.PostAsJsonAsync(CheckoutRoute, request);
            Assert.Contains(response.StatusCode, new[] { HttpStatusCode.OK, HttpStatusCode.Created });
            return (response.StatusCode, Assert.IsType<CheckoutResultDto>(await response.Content.ReadFromJsonAsync<CheckoutResultDto>()));
        }
        var attempts = await RaceAsync(() => CheckoutAsync(f.Alice.Client), () => CheckoutAsync(second));
        var created = Assert.Single(new[] { attempts.First, attempts.Second }, x => x.Status == HttpStatusCode.Created).Result;
        var replay = Assert.Single(new[] { attempts.First, attempts.Second }, x => x.Status == HttpStatusCode.OK).Result;
        Assert.False(created.IsReplay);
        Assert.True(replay.IsReplay);
        Assert.Equal(created.OrderId, replay.OrderId);
        var placed = Assert.Single(await EventsAsync(f, f.Alice, created, NotificationEventKind.OrderPlaced));
        await StatusAsync(f, created.OrderId, OrderStatus.Confirmed);
        Assert.Equal(2, await UnreadAsync(f.Alice.Client));
        var race = await RaceAsync(
            () => SendAsync<NotificationDto>(f.Alice.Client, HttpMethod.Patch, ReadUrl(placed.NotificationId)),
            () => MarkAllAsync(second));
        Assert.True(race.First.IsRead);
        Assert.NotNull(race.First.ReadAtUtc);
        Assert.InRange(race.Second, 1, 2);
        var before = await f.Db.Notifications.AsNoTracking().SingleAsync(x => x.Id == placed.NotificationId);
        Assert.Equal(0, await UnreadAsync(second));
        var repeat = await RaceAsync(
            () => SendAsync<NotificationDto>(f.Alice.Client, HttpMethod.Patch, ReadUrl(placed.NotificationId)),
            () => SendAsync<NotificationDto>(second, HttpMethod.Patch, ReadUrl(placed.NotificationId)));
        Assert.Equal(race.First.ReadAtUtc, repeat.First.ReadAtUtc);
        Assert.Equal(repeat.First, repeat.Second);
        var after = await f.Db.Notifications.AsNoTracking().SingleAsync(x => x.Id == placed.NotificationId);
        Assert.Equal(before.ReadAt, after.ReadAt);
        Assert.Equal(before.UpdatedAt, after.UpdatedAt);
        Assert.Equal(0, await MarkAllAsync(second));
        Assert.Equal(1, await UsageAsync(f));
        Assert.Equal(8, await StockAsync(f, f.Alice));
        Assert.Equal(1, await f.Db.Orders.CountAsync(x => x.UserId == f.Alice.User.Id));
    });

    private static async Task<(T First, U Second)> RaceAsync<T, U>(Func<Task<T>> first, Func<Task<U>> second)
    {
        var gate = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
        async Task<V> Run<V>(Func<Task<V>> work) { await gate.Task; return await work(); }
        var a = Run(first); var b = Run(second); gate.SetResult();
        await Task.WhenAll(a, b);
        return (await a, await b);
    }

    private static async Task<IReadOnlyList<NotificationDto>> EventsAsync(Fixture f, Shopper shopper, CheckoutResultDto order, params NotificationEventKind[] expected)
    {
        var page = await SendAsync<NotificationPageDto>(shopper.Client, HttpMethod.Get, Route);
        Assert.Equal(expected.Length, page.TotalCount);
        Assert.Equal(expected.Length, page.Items.Count);
        Assert.Equal(expected.OrderBy(x => x).ToArray(), page.Items.Select(x => x.EventKind!.Value).OrderBy(x => x).ToArray());
        var rows = await f.Db.Notifications.AsNoTracking().Where(x => x.OrderId == order.OrderId).ToListAsync();
        Assert.Equal(expected.Length, rows.Count);
        foreach (var dto in page.Items)
        {
            var row = Assert.Single(rows, x => x.Id == dto.NotificationId);
            Assert.Equal(shopper.User.Id, row.UserId);
            Assert.Equal(order.OrderId, dto.OrderId);
            Assert.Equal(row.EventKind, dto.EventKind);
            Assert.Equal(dto.EventKind == NotificationEventKind.CodPaymentCollected ? NotificationType.Payment : NotificationType.Order, dto.Type);
            Assert.Equal(row.Type, dto.Type);
            Assert.Equal($"/orders/{order.OrderId:D}", dto.TargetUrl);
            Assert.Equal(row.TargetUrl, dto.TargetUrl);
            Assert.Contains(order.OrderCode, dto.Content);
            Assert.False(string.IsNullOrWhiteSpace(dto.Title));
            Assert.Equal(DateTimeKind.Utc, dto.CreatedAtUtc.Kind);
            Assert.Equal(row.ReadAt.HasValue, dto.IsRead);
            Assert.Equal(row.ReadAt, dto.ReadAtUtc);
            Assert.Equal(row.CreatedAt, dto.CreatedAtUtc);
        }
        return page.Items;
    }

    private static string ReadUrl(Guid id) => $"{Route}/{id:D}/read";
    private static string StatusUrl(Guid id) => $"/api/admin/orders/{id:D}/status";
    private static string CodUrl(Guid id) => $"/api/admin/orders/{id:D}/payments/cod/confirm";
    private static Task<OrderStatusUpdateResultDto> StatusAsync(Fixture f, Guid id, OrderStatus status) =>
        SendAsync<OrderStatusUpdateResultDto>(f.Admin, HttpMethod.Patch, StatusUrl(id), body: new { status = (int)status });
    private static async Task<int> UnreadAsync(HttpClient client) => (await SendAsync<UnreadNotificationCountDto>(client, HttpMethod.Get, Route + "/unread-count")).UnreadCount;
    private static async Task<int> MarkAllAsync(HttpClient client) => (await SendAsync<MarkAllNotificationsReadResultDto>(client, HttpMethod.Patch, Route + "/read-all")).MarkedCount;
    private static CheckoutRequestDto Request(Shopper s, string? code = null) => new() { CheckoutRequestId = Guid.NewGuid(), ShippingAddressId = s.Address.Id, PaymentMethod = PaymentMethod.CashOnDelivery, VoucherCode = code };
    private static Task<int> UsageAsync(Fixture f) => f.Db.Vouchers.Where(x => x.Id == f.Voucher.Id).Select(x => x.UsedCount).SingleAsync();
    private static Task<int> StockAsync(Fixture f, Shopper s) => f.Db.Products.Where(x => x.Id == s.Product.Id).Select(x => x.StockQuantity).SingleAsync();

    private static async Task<T> SendAsync<T>(HttpClient client, HttpMethod method, string url, HttpStatusCode status = HttpStatusCode.OK, object? body = null)
    {
        using var request = new HttpRequestMessage(method, url);
        if (body is not null) request.Content = JsonContent.Create(body);
        using var response = await client.SendAsync(request);
        Assert.Equal(status, response.StatusCode);
        if (url.StartsWith(Route, StringComparison.Ordinal)) Assert.True(response.Headers.CacheControl?.NoStore == true);
        return Assert.IsType<T>(await response.Content.ReadFromJsonAsync<T>());
    }
    private static async Task ExpectStatusAsync(HttpClient client, HttpMethod method, string url, HttpStatusCode status, object? body = null)
    {
        using var request = new HttpRequestMessage(method, url);
        if (body is not null) request.Content = JsonContent.Create(body);
        using var response = await client.SendAsync(request);
        Assert.Equal(status, response.StatusCode);
    }
    private static async Task NotFoundAsync(HttpClient client, HttpMethod method, string url)
    {
        using var request = new HttpRequestMessage(method, url);
        using var response = await client.SendAsync(request);
        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        Assert.Equal("NOTIFICATION_NOT_FOUND", Assert.IsType<ProblemDetails>(await response.Content.ReadFromJsonAsync<ProblemDetails>()).Detail);
    }
    private static HttpClient Client(TestApiFactory factory) => factory.CreateClient(new WebApplicationFactoryClientOptions { BaseAddress = new Uri("https://localhost"), AllowAutoRedirect = false });
    private static async Task LoginAsync(HttpClient client, User user)
    {
        var login = await SendAsync<LoginResponseDto>(client, HttpMethod.Post, "/api/auth/login", body: new LoginDto { Email = user.Email, Password = Password });
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", login.AccessToken);
    }
    private static async Task WithFixtureAsync(Func<Fixture, Task> action)
    {
        var connection = Environment.GetEnvironmentVariable("FLOWERSHOP_TEST_CONNECTION_STRING") ?? throw new InvalidOperationException("Missing FLOWERSHOP_TEST_CONNECTION_STRING.");
        using var factory = new TestApiFactory(connection);
        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<FlowerShopDbContext>();
        var hasher = scope.ServiceProvider.GetRequiredService<IPasswordHasher<User>>();
        Assert.Contains(await db.Database.GetAppliedMigrationsAsync(), x => x.EndsWith("_AddNotificationOrderEventSupport", StringComparison.Ordinal));
        User NewUser(UserRole role)
        {
            var user = new User { FullName = "Notification Lifecycle Test", Email = $"nlf-{Guid.NewGuid():N}@example.invalid", Role = role, IsActive = true };
            user.PasswordHash = hasher.HashPassword(user, Password);
            return user;
        }
        var category = new Category { Name = "Notification Lifecycle Test", Slug = $"nlf-cat-{Guid.NewGuid():N}" };
        using var aliceClient = Client(factory); using var bobClient = Client(factory); using var adminClient = Client(factory);
        Shopper NewShopper(HttpClient client)
        {
            var user = NewUser(UserRole.Customer);
            var product = new Product { CategoryId = category.Id, Name = "Rose", Slug = $"nlf-product-{Guid.NewGuid():N}", Price = 250000m, StockQuantity = 10, IsActive = true };
            var cart = new Cart { UserId = user.Id };
            var address = new UserAddress { UserId = user.Id, RecipientName = "Test Customer", RecipientPhone = "0900000000", AddressLine = "Test Street", Ward = "Ward", District = "District", Province = "Da Nang", CountryCode = "VN", IsDefault = true };
            return new Shopper(client, user, product, cart, address);
        }
        var alice = NewShopper(aliceClient); var bob = NewShopper(bobClient); var admin = NewUser(UserRole.Admin);
        var now = DateTime.UtcNow;
        var voucher = new Voucher { Code = $"NLF-{Guid.NewGuid():N}".ToUpperInvariant(), DiscountType = DiscountType.Percentage, DiscountValue = 20m, MinOrderAmount = 300000m, UsageLimit = 5, PerUserLimit = 1, UsedCount = 0, IsActive = true, StartAt = now.AddDays(-1), EndAt = now.AddDays(1) };
        Guid[] users = [alice.User.Id, bob.User.Id, admin.Id]; Guid[] carts = [alice.Cart.Id, bob.Cart.Id]; Guid[] products = [alice.Product.Id, bob.Product.Id];
        try
        {
            db.AddRange(category, voucher, admin);
            foreach (var s in new[] { alice, bob })
            {
                db.AddRange(s.User, s.Product, s.Cart, s.Address, new CartItem { CartId = s.Cart.Id, ProductId = s.Product.Id, Quantity = 2 });
            }
            await db.SaveChangesAsync(); db.ChangeTracker.Clear();
            await LoginAsync(aliceClient, alice.User); await LoginAsync(bobClient, bob.User); await LoginAsync(adminClient, admin);
            await action(new Fixture(factory, db, alice, bob, adminClient, voucher));
        }
        finally
        {
            db.ChangeTracker.Clear();
            var orders = await db.Orders.Where(x => users.Contains(x.UserId)).Select(x => x.Id).ToArrayAsync();
            await db.Notifications.Where(x => users.Contains(x.UserId) || (x.OrderId.HasValue && orders.Contains(x.OrderId.Value))).ExecuteDeleteAsync();
            await db.Payments.Where(x => orders.Contains(x.OrderId)).ExecuteDeleteAsync();
            await db.OrderItems.Where(x => orders.Contains(x.OrderId)).ExecuteDeleteAsync();
            await db.Orders.Where(x => orders.Contains(x.Id)).ExecuteDeleteAsync();
            await db.CartItems.Where(x => carts.Contains(x.CartId)).ExecuteDeleteAsync();
            await db.Carts.Where(x => carts.Contains(x.Id)).ExecuteDeleteAsync();
            await db.UserAddresses.Where(x => users.Contains(x.UserId)).ExecuteDeleteAsync();
            await db.Products.Where(x => products.Contains(x.Id)).ExecuteDeleteAsync();
            await db.Categories.Where(x => x.Id == category.Id).ExecuteDeleteAsync();
            await db.Vouchers.Where(x => x.Id == voucher.Id).ExecuteDeleteAsync();
            await db.Users.Where(x => users.Contains(x.Id)).ExecuteDeleteAsync();
        }
    }
    private sealed record Shopper(HttpClient Client, User User, Product Product, Cart Cart, UserAddress Address);
    private sealed record Fixture(TestApiFactory Factory, FlowerShopDbContext Db, Shopper Alice, Shopper Bob, HttpClient Admin, Voucher Voucher);
}
