using FlowerShop.Application.Common.Exceptions;
using FlowerShop.Application.Common.Payments;
using FlowerShop.Application.Common.Pricing;
using FlowerShop.Application.DTOs.Orders;
using FlowerShop.Application.Interfaces.Services;
using FlowerShop.Application.Services;
using FlowerShop.Domain.Common;
using FlowerShop.Domain.Entities;
using FlowerShop.Domain.Enums;
using FlowerShop.Domain.Interfaces;
using FlowerShop.Domain.Interfaces.Repositories;
using FlowerShop.Infrastructure.Data;
using FlowerShop.IntegrationTests.Helpers;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Xunit;

namespace FlowerShop.IntegrationTests.Application;

public sealed class NotificationEventIntegrationTests
{
    [Fact]
    public Task CheckoutReplayAndDelivery_ShouldPublishEachEventExactlyOnce() => WithFixtureAsync(async f =>
    {
        var request = Request(f);
        var created = await CallAsync<ICheckoutService, CheckoutResultDto>(f, s => s.CheckoutAsync(f.Customer.Id, request));
        Assert.False(created.IsReplay);
        var replay = await CallAsync<ICheckoutService, CheckoutResultDto>(f, s => s.CheckoutAsync(f.Customer.Id, request));
        Assert.True(replay.IsReplay);
        Assert.Equal(created.OrderId, replay.OrderId);
        await AssertEventsAsync(f, created.OrderId, NotificationEventKind.OrderPlaced);
        foreach (var status in new[] { OrderStatus.Confirmed, OrderStatus.Preparing, OrderStatus.Shipping })
            await CallAsync<IAdminOrderStatusService, OrderStatusUpdateResultDto>(f, s => s.UpdateStatusAsync(f.Admin.Id, created.OrderId, status));
        await Assert.ThrowsAsync<BusinessException>(() => CallAsync<IAdminOrderStatusService, OrderStatusUpdateResultDto>(f,
            s => s.UpdateStatusAsync(f.Admin.Id, created.OrderId, OrderStatus.Delivered)));
        await AssertEventsAsync(f, created.OrderId, NotificationEventKind.OrderPlaced, NotificationEventKind.OrderConfirmed,
            NotificationEventKind.OrderPreparing, NotificationEventKind.OrderShipping);
        await CallAsync<ICodPaymentSettlementService, CodPaymentSettlementResultDto>(f, s => s.ConfirmCollectedAsync(f.Admin.Id, created.OrderId));
        await Assert.ThrowsAsync<BusinessException>(() => CallAsync<ICodPaymentSettlementService, CodPaymentSettlementResultDto>(f,
            s => s.ConfirmCollectedAsync(f.Admin.Id, created.OrderId)));
        await CallAsync<IAdminOrderStatusService, OrderStatusUpdateResultDto>(f, s => s.UpdateStatusAsync(f.Admin.Id, created.OrderId, OrderStatus.Delivered));
        await AssertEventsAsync(f, created.OrderId, NotificationEventKind.OrderPlaced, NotificationEventKind.OrderConfirmed,
            NotificationEventKind.OrderPreparing, NotificationEventKind.OrderShipping, NotificationEventKind.CodPaymentCollected,
            NotificationEventKind.OrderDelivered);
        Assert.Equal(OrderStatus.Delivered, await f.Db.Orders.Where(x => x.Id == created.OrderId).Select(x => x.Status).SingleAsync());
        Assert.Equal(PaymentStatus.Paid, await f.Db.Payments.Where(x => x.OrderId == created.OrderId).Select(x => x.Status).SingleAsync());
    });

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public Task Cancellation_ShouldNotifyOwnerAndRestoreVoucherAndStock(bool byAdmin) => WithFixtureAsync(async f =>
    {
        var request = Request(f);
        var created = await CallAsync<ICheckoutService, CheckoutResultDto>(f, s => s.CheckoutAsync(f.Customer.Id, request));
        Task<OrderStatusUpdateResultDto> Cancel() => CallAsync<IOrderCancellationService, OrderStatusUpdateResultDto>(f,
            s => byAdmin ? s.CancelByAdminAsync(f.Admin.Id, created.OrderId) : s.CancelByCustomerAsync(f.Customer.Id, created.OrderId));
        await Cancel();
        await Assert.ThrowsAsync<BusinessException>(() => Cancel());
        var replay = await CallAsync<ICheckoutService, CheckoutResultDto>(f, s => s.CheckoutAsync(f.Customer.Id, request));
        Assert.True(replay.IsReplay);
        await AssertEventsAsync(f, created.OrderId, NotificationEventKind.OrderPlaced, NotificationEventKind.OrderCancelled);
        Assert.Equal(10, await StockAsync(f));
        Assert.Equal(0, await UsageAsync(f));
        Assert.Equal(PaymentStatus.Cancelled, await f.Db.Payments.Where(x => x.OrderId == created.OrderId).Select(x => x.Status).SingleAsync());
    });

    [Fact]
    public Task ConcurrentCheckoutAndCancellation_ShouldNotDuplicateEvents() => WithFixtureAsync(async f =>
    {
        var request = Request(f);
        var checkouts = await Task.WhenAll(Enumerable.Range(0, 2).Select(_ =>
            CallAsync<ICheckoutService, CheckoutResultDto>(f, s => s.CheckoutAsync(f.Customer.Id, request))));
        var created = Assert.Single(checkouts, x => !x.IsReplay);
        Assert.Single(checkouts, x => x.IsReplay);
        Assert.All(checkouts, x => Assert.Equal(created.OrderId, x.OrderId));
        await AssertEventsAsync(f, created.OrderId, NotificationEventKind.OrderPlaced);
        async Task<bool> CancelAsync()
        {
            try
            {
                await CallAsync<IOrderCancellationService, OrderStatusUpdateResultDto>(f, s => s.CancelByCustomerAsync(f.Customer.Id, created.OrderId));
                return true;
            }
            catch (BusinessException ex)
            {
                Assert.Equal("ORDER_ALREADY_CANCELLED", ex.Message);
                return false;
            }
        }
        var results = await Task.WhenAll(CancelAsync(), CancelAsync());
        Assert.Single(results, x => x);
        await AssertEventsAsync(f, created.OrderId, NotificationEventKind.OrderPlaced, NotificationEventKind.OrderCancelled);
        Assert.Equal(10, await StockAsync(f));
        Assert.Equal(0, await UsageAsync(f));
    });

    [Fact]
    public Task CheckoutFailureAfterSavingNotification_ShouldRollbackAllWrites() => WithFixtureAsync(async f =>
    {
        var request = Request(f);
        using var scope = f.Factory.Services.CreateScope();
        var sp = scope.ServiceProvider;
        var db = sp.GetRequiredService<FlowerShopDbContext>();
        var wrapper = new FailAfterSaveUnitOfWork(sp.GetRequiredService<IUnitOfWork>(), db, f.Customer.Id);
        var service = new CheckoutService(wrapper, sp.GetRequiredService<IProductStockRepository>(),
            sp.GetRequiredService<ICheckoutPricingService>(), sp.GetRequiredService<IVoucherUsageWriteRepository>(), new CheckoutVoucherRollout(true), sp.GetRequiredService<ShippingPolicy>(),
            sp.GetRequiredService<OnlinePaymentSettings>());
        var ex = await Assert.ThrowsAsync<InvalidOperationException>(() => service.CheckoutAsync(f.Customer.Id, request));
        Assert.Equal("FORCED_NOTIFICATION_ROLLBACK", ex.Message);
        Assert.True(wrapper.ObservedNotification);
        Assert.Null(db.Database.CurrentTransaction);
        Assert.False(await f.Db.Orders.AnyAsync(x => x.UserId == f.Customer.Id));
        Assert.False(await f.Db.Notifications.AnyAsync(x => x.UserId == f.Customer.Id));
        Assert.Equal(10, await StockAsync(f));
        Assert.Equal(0, await UsageAsync(f));
        Assert.Equal(2, await f.Db.CartItems.Where(x => x.CartId == f.Cart.Id).SumAsync(x => x.Quantity));
        var retry = await CallAsync<ICheckoutService, CheckoutResultDto>(f, s => s.CheckoutAsync(f.Customer.Id, request));
        Assert.False(retry.IsReplay);
        await AssertEventsAsync(f, retry.OrderId, NotificationEventKind.OrderPlaced);
    });

    [Fact]
    public Task DuplicateCancellationEvent_ShouldFailClosedAndRollbackRestoration() => WithFixtureAsync(async f =>
    {
        var created = await CallAsync<ICheckoutService, CheckoutResultDto>(f, s => s.CheckoutAsync(f.Customer.Id, Request(f)));
        // Artificial inconsistent history: force a genuine unique-index failure during cancellation.
        f.Db.Notifications.Add(new Notification { UserId = f.Customer.Id, OrderId = created.OrderId,
            Type = NotificationType.Order, EventKind = NotificationEventKind.OrderCancelled,
            Title = "Synthetic duplicate", Content = "Test-only fault injection" });
        await f.Db.SaveChangesAsync(); f.Db.ChangeTracker.Clear();
        var ex = await Assert.ThrowsAsync<DbUpdateException>(() => CallAsync<IOrderCancellationService, OrderStatusUpdateResultDto>(f,
            s => s.CancelByCustomerAsync(f.Customer.Id, created.OrderId)));
        Assert.Contains("UX_Notifications_OrderId_EventKind", ex.InnerException?.Message ?? "");
        Assert.Equal(OrderStatus.Pending, await f.Db.Orders.Where(x => x.Id == created.OrderId).Select(x => x.Status).SingleAsync());
        Assert.Equal(PaymentStatus.Pending, await f.Db.Payments.Where(x => x.OrderId == created.OrderId).Select(x => x.Status).SingleAsync());
        Assert.Equal(8, await StockAsync(f));
        Assert.Equal(1, await UsageAsync(f));
        Assert.Equal(2, await f.Db.Notifications.CountAsync(x => x.OrderId == created.OrderId));
    });

    private static async Task AssertEventsAsync(Fixture f, Guid orderId, params NotificationEventKind[] expected)
    {
        var orderCode = await f.Db.Orders.Where(x => x.Id == orderId).Select(x => x.OrderCode).SingleAsync();
        var rows = await f.Db.Notifications.AsNoTracking().Where(x => x.OrderId == orderId).ToListAsync();
        Assert.Equal(expected.OrderBy(x => x).ToArray(), rows.Select(x => x.EventKind!.Value).OrderBy(x => x).ToArray());
        Assert.All(rows, n =>
        {
            Assert.Equal(f.Customer.Id, n.UserId);
            Assert.Equal(n.EventKind == NotificationEventKind.CodPaymentCollected ? NotificationType.Payment : NotificationType.Order, n.Type);
            Assert.Equal($"/orders/{orderId:D}", n.TargetUrl);
            Assert.False(string.IsNullOrWhiteSpace(n.Title));
            Assert.Contains(orderCode, n.Content);
            Assert.Null(n.ReadAt);
            Assert.Null(n.UpdatedAt);
        });
        Assert.False(await f.Db.Notifications.AnyAsync(x => x.UserId == f.Admin.Id));
    }

    private static CheckoutRequestDto Request(Fixture f) => new()
    { CheckoutRequestId = Guid.NewGuid(), ShippingAddressId = f.Address.Id, PaymentMethod = PaymentMethod.CashOnDelivery, VoucherCode = f.Voucher.Code };
    private static Task<int> StockAsync(Fixture f) => f.Db.Products.Where(x => x.Id == f.Product.Id).Select(x => x.StockQuantity).SingleAsync();
    private static Task<int> UsageAsync(Fixture f) => f.Db.Vouchers.Where(x => x.Id == f.Voucher.Id).Select(x => x.UsedCount).SingleAsync();
    private static async Task<TResult> CallAsync<TService, TResult>(Fixture f, Func<TService, Task<TResult>> action) where TService : notnull
    {
        using var scope = f.Factory.Services.CreateScope();
        return await action(scope.ServiceProvider.GetRequiredService<TService>());
    }

    private sealed class FailAfterSaveUnitOfWork(IUnitOfWork inner, FlowerShopDbContext db, Guid customerId) : IUnitOfWork
    {
        public bool ObservedNotification { get; private set; }
        public IGenericRepository<T> GetRepository<T>() where T : BaseEntity => inner.GetRepository<T>();
        public Task<int> SaveChangesAsync(CancellationToken cancellationToken = default) => inner.SaveChangesAsync(cancellationToken);
        public Task AcquireTransactionLockAsync(string resource, CancellationToken cancellationToken = default) => inner.AcquireTransactionLockAsync(resource, cancellationToken);
        public Task<TResult> ExecuteInTransactionAsync<TResult>(Func<CancellationToken, Task<TResult>> operation, CancellationToken cancellationToken = default)
            => inner.ExecuteInTransactionAsync(operation, cancellationToken);
        public Task<TResult> ExecuteInLockedTransactionAsync<TResult>(string resource, Func<CancellationToken, Task<TResult>> operation, CancellationToken cancellationToken = default)
            => inner.ExecuteInLockedTransactionAsync<TResult>(resource, async ct =>
            {
                await operation(ct);
                await inner.SaveChangesAsync(ct);
                ObservedNotification = await db.Notifications.AsNoTracking().AnyAsync(x => x.UserId == customerId && x.EventKind == NotificationEventKind.OrderPlaced, ct);
                throw new InvalidOperationException("FORCED_NOTIFICATION_ROLLBACK");
            }, cancellationToken);
    }

    private static async Task WithFixtureAsync(Func<Fixture, Task> action)
    {
        var connection = Environment.GetEnvironmentVariable("FLOWERSHOP_TEST_CONNECTION_STRING")
            ?? throw new InvalidOperationException("Missing FLOWERSHOP_TEST_CONNECTION_STRING.");
        using var factory = new TestApiFactory(connection);
        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<FlowerShopDbContext>();
        Assert.Contains(await db.Database.GetAppliedMigrationsAsync(), x => x.EndsWith("_AddNotificationOrderEventSupport", StringComparison.Ordinal));
        User NewUser(UserRole role) => new() { FullName = "Notification Event Test", Email = $"nev-{Guid.NewGuid():N}@example.invalid",
            PasswordHash = "not-used-for-login", Role = role, IsActive = true };
        var customer = NewUser(UserRole.Customer); var admin = NewUser(UserRole.Admin);
        var category = new Category { Name = "Notification Event Test", Slug = $"nev-cat-{Guid.NewGuid():N}" };
        var product = new Product { CategoryId = category.Id, Name = "Rose", Slug = $"nev-product-{Guid.NewGuid():N}", Price = 250000m, StockQuantity = 10, IsActive = true };
        var cart = new Cart { UserId = customer.Id };
        var address = new UserAddress { UserId = customer.Id, RecipientName = "Test Customer", RecipientPhone = "0900000000", AddressLine = "Test Street",
            Ward = "Ward", District = "District", Province = "Da Nang", CountryCode = "VN", IsDefault = true };
        var now = DateTime.UtcNow;
        var voucher = new Voucher { Code = $"NEV-{Guid.NewGuid():N}".ToUpperInvariant(), DiscountType = DiscountType.Percentage,
            DiscountValue = 20m, MinOrderAmount = 300000m, UsageLimit = 5, PerUserLimit = 1, UsedCount = 0, IsActive = true,
            StartAt = now.AddDays(-1), EndAt = now.AddDays(1) };
        try
        {
            db.AddRange(customer, admin, category, product, cart, address, voucher,
                new CartItem { CartId = cart.Id, ProductId = product.Id, Quantity = 2 });
            await db.SaveChangesAsync(); db.ChangeTracker.Clear();
            await action(new Fixture(factory, db, customer, admin, product, cart, address, voucher));
        }
        finally
        {
            db.ChangeTracker.Clear();
            var orderIds = await db.Orders.Where(x => x.UserId == customer.Id).Select(x => x.Id).ToArrayAsync();
            await db.Notifications.Where(x => x.UserId == customer.Id || x.UserId == admin.Id || (x.OrderId.HasValue && orderIds.Contains(x.OrderId.Value))).ExecuteDeleteAsync();
            await db.Payments.Where(x => orderIds.Contains(x.OrderId)).ExecuteDeleteAsync();
            await db.OrderItems.Where(x => orderIds.Contains(x.OrderId)).ExecuteDeleteAsync();
            await db.Orders.Where(x => orderIds.Contains(x.Id)).ExecuteDeleteAsync();
            await db.CartItems.Where(x => x.CartId == cart.Id).ExecuteDeleteAsync();
            await db.Carts.Where(x => x.Id == cart.Id).ExecuteDeleteAsync();
            await db.UserAddresses.Where(x => x.Id == address.Id).ExecuteDeleteAsync();
            await db.Products.Where(x => x.Id == product.Id).ExecuteDeleteAsync();
            await db.Categories.Where(x => x.Id == category.Id).ExecuteDeleteAsync();
            await db.Vouchers.Where(x => x.Id == voucher.Id).ExecuteDeleteAsync();
            await db.Users.Where(x => x.Id == customer.Id || x.Id == admin.Id).ExecuteDeleteAsync();
        }
    }
    private sealed record Fixture(TestApiFactory Factory, FlowerShopDbContext Db, User Customer, User Admin,
        Product Product, Cart Cart, UserAddress Address, Voucher Voucher);
}
