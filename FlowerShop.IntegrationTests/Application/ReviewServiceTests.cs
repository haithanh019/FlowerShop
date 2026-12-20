using System.ComponentModel.DataAnnotations;
using FlowerShop.Application.Common.Exceptions;
using FlowerShop.Application.DTOs.Reviews;
using FlowerShop.Application.Interfaces.Services;
using FlowerShop.Domain.Entities;
using FlowerShop.Domain.Enums;
using FlowerShop.Infrastructure.Data;
using FlowerShop.IntegrationTests.Helpers;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Xunit;

namespace FlowerShop.IntegrationTests.Application;

public sealed class ReviewServiceTests
{
    [Fact]
    public async Task CreateUpdateDelete_ShouldPreservePurchaseAndModerationHistory()
    {
        await WithDatabaseAsync(async s =>
        {
            var created = await CreateAsync(s);
            Assert.Equal(s.Item.Id, created.OrderItemId);
            Assert.Equal(s.Order.Id, created.OrderId);
            Assert.Equal(s.Order.OrderCode, created.OrderCode);
            Assert.Equal(s.Product.Id, created.ProductId);
            Assert.Equal(s.Item.ProductName, created.ProductName);
            Assert.True(created.IsProductActive);
            Assert.Equal(5, created.Rating);
            Assert.Equal("Beautiful flowers", created.Comment);
            Assert.Equal(ReviewStatus.Published, created.Status);
            Assert.Equal(DateTimeKind.Utc, created.CreatedAtUtc.Kind);
            Assert.Null(created.UpdatedAtUtc);
            Assert.Null(created.ModerationReason);
            await ExpectAsync(() => CreateAsync(s), BusinessErrorType.Conflict, "REVIEW_ALREADY_EXISTS");

            var updated = await RunAsync(s, svc => svc.UpdateAsync(s.Alice.Id, created.ReviewId,
                new UpdateReviewDto { Rating = 4, Comment = "  Revised  " }));
            Assert.Equal(4, updated.Rating);
            Assert.Equal("Revised", updated.Comment);
            Assert.NotNull(updated.UpdatedAtUtc);
            var noOp = await RunAsync(s, svc => svc.UpdateAsync(s.Alice.Id, created.ReviewId,
                new UpdateReviewDto { Rating = 4, Comment = "Revised" }));
            Assert.Equal(updated.UpdatedAtUtc, noOp.UpdatedAtUtc);

            // Test-only seed of a valid moderation state; real admin command is a later step.
            var moderatedAt = new DateTime(2026, 11, 30, 0, 0, 0, DateTimeKind.Utc);
            await s.Db.Reviews.Where(x => x.Id == created.ReviewId).ExecuteUpdateAsync(p => p
                .SetProperty(x => x.Status, ReviewStatus.Hidden)
                .SetProperty(x => x.ModeratedAt, moderatedAt)
                .SetProperty(x => x.ModeratedByUserId, s.Admin.Id)
                .SetProperty(x => x.ModerationReason, "Moderation fixture"));
            var hidden = await RunAsync(s, svc => svc.UpdateAsync(s.Alice.Id, created.ReviewId,
                new UpdateReviewDto { Rating = 3, Comment = " \t\u2003 " }));
            Assert.Equal(ReviewStatus.Hidden, hidden.Status);
            Assert.Equal("Moderation fixture", hidden.ModerationReason);
            Assert.Null(hidden.Comment);
            await DeleteAsync(s, created.ReviewId);
            var row = await ReadReviewAsync(s, created.ReviewId);
            Assert.Equal(ReviewStatus.Deleted, row.Status);
            Assert.Equal(3, row.Rating);
            Assert.Null(row.Comment);
            Assert.Equal(s.Alice.Id, row.UserId);
            Assert.Equal(s.Item.Id, row.OrderItemId);
            Assert.Equal(s.Product.Id, row.ProductId);
            Assert.Equal(created.CreatedAtUtc, row.CreatedAt);
            Assert.Equal(s.Admin.Id, row.ModeratedByUserId);
            Assert.Equal(moderatedAt, row.ModeratedAt);
            Assert.Equal("Moderation fixture", row.ModerationReason);
            await ExpectAsync(() => CreateAsync(s), BusinessErrorType.Conflict, "REVIEW_ALREADY_EXISTS");
            await ExpectAsync(() => RunAsync(s, svc => svc.UpdateAsync(s.Alice.Id, row.Id,
                new UpdateReviewDto { Rating = 1 })), BusinessErrorType.Conflict, "REVIEW_NOT_EDITABLE");
            await ExpectAsync(() => DeleteAsync(s, row.Id), BusinessErrorType.Conflict, "REVIEW_NOT_DELETABLE");
            await AssertUnchangedPurchaseAsync(s);
        });
    }

    [Fact]
    public async Task Commands_ShouldRejectForeignMissingAndInactiveActors()
    {
        await WithDatabaseAsync(async s =>
        {
            await ExpectAsync(() => CreateAsync(s, s.Bob.Id), BusinessErrorType.NotFound, "ORDER_ITEM_NOT_FOUND");
            await ExpectAsync(() => CreateAsync(s, s.Admin.Id), BusinessErrorType.Unauthorized, "CUSTOMER_ACCESS_REQUIRED");
            await ExpectAsync(() => CreateAsync(s, Guid.NewGuid()), BusinessErrorType.Unauthorized, "CUSTOMER_ACCESS_REQUIRED");
            await ExpectAsync(() => RunAsync(s, svc => svc.CreateAsync(s.Alice.Id,
                new CreateReviewDto { OrderItemId = Guid.NewGuid(), Rating = 5 })), BusinessErrorType.NotFound, "ORDER_ITEM_NOT_FOUND");
            Assert.False(await s.Db.Reviews.AnyAsync(x => x.OrderItemId == s.Item.Id));
            var created = await CreateAsync(s);
            await ExpectAsync(() => RunAsync(s, svc => svc.UpdateAsync(s.Bob.Id, created.ReviewId,
                new UpdateReviewDto { Rating = 1 })), BusinessErrorType.NotFound, "REVIEW_NOT_FOUND");
            await ExpectAsync(() => DeleteAsync(s, created.ReviewId, s.Bob.Id), BusinessErrorType.NotFound, "REVIEW_NOT_FOUND");
            await ExpectAsync(() => DeleteAsync(s, Guid.NewGuid()), BusinessErrorType.NotFound, "REVIEW_NOT_FOUND");
            await s.Db.Users.Where(x => x.Id == s.Alice.Id).ExecuteUpdateAsync(p => p.SetProperty(x => x.IsActive, false));
            await ExpectAsync(() => CreateAsync(s), BusinessErrorType.Unauthorized, "CUSTOMER_ACCESS_REQUIRED");
            await ExpectAsync(() => RunAsync(s, svc => svc.UpdateAsync(s.Alice.Id, created.ReviewId,
                new UpdateReviewDto { Rating = 1 })), BusinessErrorType.Unauthorized, "CUSTOMER_ACCESS_REQUIRED");
            await ExpectAsync(() => DeleteAsync(s, created.ReviewId), BusinessErrorType.Unauthorized, "CUSTOMER_ACCESS_REQUIRED");
            var row = await ReadReviewAsync(s, created.ReviewId);
            Assert.Equal(5, row.Rating);
            Assert.Equal(ReviewStatus.Published, row.Status);
            Assert.Null(row.UpdatedAt);
        });
    }

    [Theory]
    [InlineData(OrderStatus.Pending)]
    [InlineData(OrderStatus.Confirmed)]
    [InlineData(OrderStatus.Preparing)]
    [InlineData(OrderStatus.Shipping)]
    [InlineData(OrderStatus.Cancelled)]
    public async Task Create_NonDeliveredOrder_ShouldFail(OrderStatus status)
    {
        await WithDatabaseAsync(async s =>
        {
            await s.Db.Orders.Where(x => x.Id == s.Order.Id).ExecuteUpdateAsync(p => p.SetProperty(x => x.Status, status));
            await ExpectAsync(() => CreateAsync(s), BusinessErrorType.Conflict, "ORDER_NOT_DELIVERED");
            Assert.False(await s.Db.Reviews.AnyAsync(x => x.OrderItemId == s.Item.Id));
        });
    }

    [Theory]
    [InlineData("pending")]
    [InlineData("missing-paid-at")]
    [InlineData("amount")]
    [InlineData("multiple")]
    [InlineData("missing")]
    [InlineData("wrong-method")]
    public async Task Create_InvalidPayment_ShouldFail(string scenario)
    {
        await WithDatabaseAsync(async s =>
        {
            var payments = s.Db.Payments.Where(x => x.OrderId == s.Order.Id);
            switch (scenario)
            {
                case "pending": await payments.ExecuteUpdateAsync(p => p.SetProperty(x => x.Status, PaymentStatus.Pending)); break;
                case "missing-paid-at": await payments.ExecuteUpdateAsync(p => p.SetProperty(x => x.PaidAt, (DateTime?)null)); break;
                case "amount": await payments.ExecuteUpdateAsync(p => p.SetProperty(x => x.Amount, 1m)); break;
                case "multiple":
                    s.Db.Payments.Add(new Payment { OrderId = s.Order.Id, Amount = s.Order.TotalAmount,
                        Currency = "VND", Method = PaymentMethod.CashOnDelivery, Status = PaymentStatus.Pending });
                    await s.Db.SaveChangesAsync(); s.Db.ChangeTracker.Clear(); break;
                case "missing": await payments.ExecuteDeleteAsync(); break;
                case "wrong-method": await payments.ExecuteUpdateAsync(p => p.SetProperty(x => x.Method, PaymentMethod.VNPay)); break;
                default: throw new InvalidOperationException(scenario);
            }
            await ExpectAsync(() => CreateAsync(s), BusinessErrorType.Conflict, "ORDER_PAYMENT_STATE_INVALID");
            Assert.False(await s.Db.Reviews.AnyAsync(x => x.OrderItemId == s.Item.Id));
        });
    }

    [Fact]
    public async Task Create_InconsistentOrderItems_ShouldFail()
    {
        await WithDatabaseAsync(async s =>
        {
            await s.Db.OrderItems.Where(x => x.Id == s.Item.Id).ExecuteUpdateAsync(p => p.SetProperty(x => x.Quantity, 1));
            await ExpectAsync(() => CreateAsync(s), BusinessErrorType.Conflict, "INVALID_ORDER_ITEMS");
            Assert.False(await s.Db.Reviews.AnyAsync(x => x.OrderItemId == s.Item.Id));
        });
    }

    [Fact]
    public async Task Create_SameProductOnSeparateOrders_ShouldAllowEachItemEvenIfProductInactive()
    {
        await WithDatabaseAsync(async s =>
        {
            await s.Db.Products.Where(x => x.Id == s.Product.Id).ExecuteUpdateAsync(p => p.SetProperty(x => x.IsActive, false));
            var first = await CreateAsync(s);
            Assert.False(first.IsProductActive);
            var (order, item) = NewPurchase(s.Alice.Id, s.Product.Id);
            s.Db.Orders.Add(order);
            await s.Db.SaveChangesAsync(); s.Db.ChangeTracker.Clear();
            var second = await RunAsync(s, svc => svc.CreateAsync(s.Alice.Id,
                new CreateReviewDto { OrderItemId = item.Id, Rating = 4 }));
            Assert.NotEqual(first.ReviewId, second.ReviewId);
            Assert.Equal(first.ProductId, second.ProductId);
            Assert.Equal(item.Id, second.OrderItemId);
            Assert.Equal(2, await s.Db.Reviews.CountAsync(x => x.UserId == s.Alice.Id));
        });
    }

    [Fact]
    public async Task Create_ConcurrentRequests_ShouldCommitOnlyOneReview()
    {
        await WithDatabaseAsync(async s =>
        {
            var gate = new TwoPartyGate();
            async Task<(CustomerReviewDto? Result, BusinessException? Error)> AttemptAsync()
            {
                await gate.ArriveAsync();
                try { return (await CreateAsync(s), null); }
                catch (BusinessException ex) { return (null, ex); }
            }
            var attempts = await Task.WhenAll(AttemptAsync(), AttemptAsync());
            var winner = Assert.Single(attempts, x => x.Result is not null);
            var loser = Assert.Single(attempts, x => x.Error is not null);
            var error = Assert.IsType<BusinessException>(loser.Error);
            Assert.Equal(BusinessErrorType.Conflict, error.ErrorType);
            Assert.Equal("REVIEW_ALREADY_EXISTS", error.Message);
            var row = Assert.Single(await s.Db.Reviews.AsNoTracking().Where(x => x.OrderItemId == s.Item.Id).ToListAsync());
            Assert.Equal(Assert.IsType<CustomerReviewDto>(winner.Result).ReviewId, row.Id);
            await AssertUnchangedPurchaseAsync(s);
        });
    }

    [Fact]
    public async Task UpdateAndDelete_ConcurrentRequests_ShouldNeverResurrectDeletedReview()
    {
        await WithDatabaseAsync(async s =>
        {
            var created = await CreateAsync(s);
            var gate = new TwoPartyGate();
            async Task<BusinessException?> EditAsync()
            {
                await gate.ArriveAsync();
                try
                {
                    await RunAsync(s, svc => svc.UpdateAsync(s.Alice.Id, created.ReviewId,
                        new UpdateReviewDto { Rating = 2, Comment = "Changed" }));
                    return null;
                }
                catch (BusinessException ex) { return ex; }
            }
            async Task RemoveAsync() { await gate.ArriveAsync(); await DeleteAsync(s, created.ReviewId); }
            var edit = EditAsync();
            var remove = RemoveAsync();
            await Task.WhenAll(edit, remove);
            var error = await edit;
            var row = await ReadReviewAsync(s, created.ReviewId);
            Assert.Equal(ReviewStatus.Deleted, row.Status);
            if (error is null) { Assert.Equal(2, row.Rating); Assert.Equal("Changed", row.Comment); }
            else
            {
                Assert.Equal(BusinessErrorType.Conflict, error.ErrorType);
                Assert.Equal("REVIEW_NOT_EDITABLE", error.Message);
                Assert.Equal(5, row.Rating);
                Assert.Equal("Beautiful flowers", row.Comment);
            }
            await AssertUnchangedPurchaseAsync(s);
        });
    }

    [Fact]
    public async Task DirectServiceCalls_ShouldValidateDtosAndIdentifiers()
    {
        await WithDatabaseAsync(async s =>
        {
            await Assert.ThrowsAsync<ValidationException>(() => RunAsync(s, svc => svc.CreateAsync(s.Alice.Id,
                new CreateReviewDto { OrderItemId = s.Item.Id, Rating = 0 })));
            await Assert.ThrowsAsync<ValidationException>(() => RunAsync(s, svc => svc.CreateAsync(s.Alice.Id,
                new CreateReviewDto { Rating = 5 })));
            await Assert.ThrowsAsync<ValidationException>(() => CreateAsync(s, Guid.Empty));
            await Assert.ThrowsAsync<ValidationException>(() => DeleteAsync(s, Guid.Empty));
            Assert.False(await s.Db.Reviews.AnyAsync(x => x.OrderItemId == s.Item.Id));
            var created = await CreateAsync(s);
            await Assert.ThrowsAsync<ValidationException>(() => RunAsync(s, svc => svc.UpdateAsync(s.Alice.Id,
                created.ReviewId, new UpdateReviewDto { Rating = null })));
            Assert.Equal(5, (await ReadReviewAsync(s, created.ReviewId)).Rating);
        });
    }

    [Fact]
    public async Task Delete_OwnReviewWithLaterPaymentAnomaly_ShouldStillAllowWithdrawal()
    {
        await WithDatabaseAsync(async s =>
        {
            var created = await CreateAsync(s);
            await s.Db.Payments.Where(x => x.OrderId == s.Order.Id).ExecuteUpdateAsync(p => p.SetProperty(x => x.PaidAt, (DateTime?)null));
            await ExpectAsync(() => RunAsync(s, svc => svc.UpdateAsync(s.Alice.Id, created.ReviewId,
                new UpdateReviewDto { Rating = 4 })), BusinessErrorType.Conflict, "ORDER_PAYMENT_STATE_INVALID");
            await DeleteAsync(s, created.ReviewId);
            Assert.Equal(ReviewStatus.Deleted, (await ReadReviewAsync(s, created.ReviewId)).Status);
        });
    }

    [Fact]
    public async Task Commands_CorruptProductLink_ShouldFailWithoutChangingReview()
    {
        await WithDatabaseAsync(async s =>
        {
            var created = await CreateAsync(s);
            var other = new Product { CategoryId = s.Product.CategoryId, Name = "Other Rose",
                Slug = $"rv-other-{Guid.NewGuid():N}", Price = 100000m, StockQuantity = 1, IsActive = true };
            s.Db.Products.Add(other);
            await s.Db.SaveChangesAsync(); s.Db.ChangeTracker.Clear();
            await s.Db.Reviews.Where(x => x.Id == created.ReviewId)
                .ExecuteUpdateAsync(p => p.SetProperty(x => x.ProductId, other.Id));
            await ExpectAsync(() => RunAsync(s, svc => svc.UpdateAsync(s.Alice.Id, created.ReviewId,
                new UpdateReviewDto { Rating = 1 })), BusinessErrorType.Conflict, "REVIEW_PURCHASE_DATA_INVALID");
            await ExpectAsync(() => DeleteAsync(s, created.ReviewId), BusinessErrorType.Conflict, "REVIEW_PURCHASE_DATA_INVALID");
            var row = await ReadReviewAsync(s, created.ReviewId);
            Assert.Equal(other.Id, row.ProductId);
            Assert.Equal(5, row.Rating);
            Assert.Equal(ReviewStatus.Published, row.Status);
            Assert.Null(row.UpdatedAt);
        });
    }

    private static Task<CustomerReviewDto> CreateAsync(State s, Guid? actor = null) => RunAsync(s, svc =>
        svc.CreateAsync(actor ?? s.Alice.Id, new CreateReviewDto { OrderItemId = s.Item.Id,
            Rating = 5, Comment = "  Beautiful flowers  " }));

    private static async Task DeleteAsync(State s, Guid reviewId, Guid? actor = null)
    {
        using var scope = s.Factory.Services.CreateScope();
        await scope.ServiceProvider.GetRequiredService<IReviewService>().DeleteAsync(actor ?? s.Alice.Id, reviewId);
    }

    private static async Task<T> RunAsync<T>(State s, Func<IReviewService, Task<T>> action)
    {
        using var scope = s.Factory.Services.CreateScope();
        return await action(scope.ServiceProvider.GetRequiredService<IReviewService>());
    }

    private static async Task ExpectAsync(Func<Task> action, BusinessErrorType type, string code)
    {
        var error = await Assert.ThrowsAsync<BusinessException>(action);
        Assert.Equal(type, error.ErrorType);
        Assert.Equal(code, error.Message);
    }

    private static Task<Review> ReadReviewAsync(State s, Guid id) =>
        s.Db.Reviews.AsNoTracking().SingleAsync(x => x.Id == id);

    private static async Task AssertUnchangedPurchaseAsync(State s)
    {
        var order = await s.Db.Orders.AsNoTracking().SingleAsync(x => x.Id == s.Order.Id);
        Assert.Equal(OrderStatus.Delivered, order.Status);
        Assert.Equal(500000m, order.TotalAmount);
        Assert.Equal(0m, order.DiscountAmount);
        Assert.Null(order.VoucherId);
        Assert.Null(order.UpdatedAt);
        var payment = await s.Db.Payments.AsNoTracking().SingleAsync(x => x.OrderId == order.Id);
        Assert.Equal(PaymentStatus.Paid, payment.Status);
        Assert.Equal(order.TotalAmount, payment.Amount);
        Assert.NotNull(payment.PaidAt);
        Assert.Equal(8, await s.Db.Products.Where(x => x.Id == s.Product.Id).Select(x => x.StockQuantity).SingleAsync());
    }

    private static (Order Order, OrderItem Item) NewPurchase(Guid userId, Guid productId)
    {
        var item = new OrderItem { ProductId = productId, ProductName = "Purchased Rose", Quantity = 2, UnitPrice = 250000m };
        var order = new Order
        {
            UserId = userId, OrderCode = $"RV-{Guid.NewGuid():N}", Status = OrderStatus.Delivered,
            RecipientName = "Review Test", RecipientPhone = "0900000000", ShippingAddressLine = "Test Street",
            ShippingWard = "Ward", ShippingDistrict = "District", ShippingProvince = "Da Nang", ShippingCountryCode = "VN",
            Subtotal = 500000m, TotalAmount = 500000m,
            Items = [item], Payments = [new Payment { Method = PaymentMethod.CashOnDelivery, Status = PaymentStatus.Paid,
                Amount = 500000m, Currency = "VND", PaidAt = DateTime.UtcNow }]
        };
        return (order, item);
    }

    private static async Task WithDatabaseAsync(Func<State, Task> action)
    {
        var connection = Environment.GetEnvironmentVariable("FLOWERSHOP_TEST_CONNECTION_STRING")
            ?? throw new InvalidOperationException("Missing FLOWERSHOP_TEST_CONNECTION_STRING.");
        using var factory = new TestApiFactory(connection);
        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<FlowerShopDbContext>();
        Assert.Contains("20261130052813_AddReviewModerationSupport", await db.Database.GetAppliedMigrationsAsync());
        User NewUser(UserRole role) => new() { FullName = "Review Test", Email = $"rv-{Guid.NewGuid():N}@example.invalid",
            PasswordHash = "not-used-for-login", IsActive = true, Role = role };
        var alice = NewUser(UserRole.Customer);
        var bob = NewUser(UserRole.Customer);
        var admin = NewUser(UserRole.Admin);
        var category = new Category { Name = "Review Test", Slug = $"rv-cat-{Guid.NewGuid():N}" };
        var product = new Product { CategoryId = category.Id, Name = "Current Rose", Slug = $"rv-product-{Guid.NewGuid():N}",
            Price = 250000m, StockQuantity = 8, IsActive = true };
        var (order, item) = NewPurchase(alice.Id, product.Id);
        Guid[] userIds = [alice.Id, bob.Id, admin.Id];
        try
        {
            db.AddRange(alice, bob, admin, category, product, order);
            await db.SaveChangesAsync(); db.ChangeTracker.Clear();
            await action(new State(factory, db, alice, bob, admin, product, order, item));
        }
        finally
        {
            db.ChangeTracker.Clear();
            var orderIds = await db.Orders.Where(x => userIds.Contains(x.UserId)).Select(x => x.Id).ToArrayAsync();
            await db.Reviews.Where(x => userIds.Contains(x.UserId)).ExecuteDeleteAsync();
            await db.Payments.Where(x => orderIds.Contains(x.OrderId)).ExecuteDeleteAsync();
            await db.OrderItems.Where(x => orderIds.Contains(x.OrderId)).ExecuteDeleteAsync();
            await db.Orders.Where(x => orderIds.Contains(x.Id)).ExecuteDeleteAsync();
            await db.Products.Where(x => x.CategoryId == category.Id).ExecuteDeleteAsync();
            await db.Categories.Where(x => x.Id == category.Id).ExecuteDeleteAsync();
            await db.Users.Where(x => userIds.Contains(x.Id)).ExecuteDeleteAsync();
        }
    }

    private sealed class TwoPartyGate
    {
        private int arrivals;
        private readonly TaskCompletionSource ready = new(TaskCreationOptions.RunContinuationsAsynchronously);
        public async Task ArriveAsync()
        {
            if (Interlocked.Increment(ref arrivals) == 2) ready.TrySetResult();
            await ready.Task.WaitAsync(TimeSpan.FromSeconds(30));
        }
    }

    private sealed record State(TestApiFactory Factory, FlowerShopDbContext Db, User Alice, User Bob, User Admin,
        Product Product, Order Order, OrderItem Item);
}
