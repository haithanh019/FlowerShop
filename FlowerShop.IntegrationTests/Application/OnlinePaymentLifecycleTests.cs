using FlowerShop.Application.Common.Exceptions;
using FlowerShop.Application.Common.Payments;
using FlowerShop.Application.DTOs.Orders;
using FlowerShop.Application.Interfaces.Services;
using FlowerShop.Domain.Entities;
using FlowerShop.Domain.Enums;
using FlowerShop.Infrastructure.Data;
using FlowerShop.IntegrationTests.Helpers;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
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
    private static Task<int> EventsAsync(State s, Guid orderId, NotificationEventKind kind) =>
        s.Db.Notifications.CountAsync(x => x.OrderId == orderId && x.EventKind == kind);

    private static async Task WithDatabaseAsync(Func<State, Task> action, bool enabled = true)
    {
        var connection = Environment.GetEnvironmentVariable("FLOWERSHOP_TEST_CONNECTION_STRING")
            ?? throw new InvalidOperationException("Missing FLOWERSHOP_TEST_CONNECTION_STRING.");
        using var factory = new TestApiFactory(connection);
        using var host = factory.WithWebHostBuilder(builder => builder.ConfigureTestServices(services =>
            services.Replace(ServiceDescriptor.Singleton(new OnlinePaymentSettings(enabled, OnlinePaymentSettings.DefaultHoldTime)))));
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
            await action(new State(host, db, customer, admin, product, address));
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
            await db.CartItems.Where(x => x.CartId == cart.Id).ExecuteDeleteAsync();
            await db.Carts.Where(x => x.Id == cart.Id).ExecuteDeleteAsync();
            await db.UserAddresses.Where(x => x.UserId == customer.Id).ExecuteDeleteAsync();
            await db.Products.Where(x => x.Id == product.Id).ExecuteDeleteAsync();
            await db.Categories.Where(x => x.Id == category.Id).ExecuteDeleteAsync();
            await db.Users.Where(x => x.Id == customer.Id || x.Id == admin.Id).ExecuteDeleteAsync();
        }
    }

    private sealed record State(WebApplicationFactory<FlowerShop.API.Program> Host, FlowerShopDbContext Db,
        User Customer, User Admin, Product Product, UserAddress Address);
}
