using System.ComponentModel.DataAnnotations;
using FlowerShop.Application.Common.Exceptions;
using FlowerShop.Application.DTOs.Reviews;
using FlowerShop.Application.Interfaces.Queries;
using FlowerShop.Application.Interfaces.Services;
using FlowerShop.Domain.Entities;
using FlowerShop.Domain.Enums;
using FlowerShop.Infrastructure.Data;
using FlowerShop.IntegrationTests.Helpers;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Xunit;

namespace FlowerShop.IntegrationTests.Application;

public sealed class AdminReviewServiceTests
{
    [Fact]
    public async Task Moderate_HideAndRestore_ShouldPreserveContentAndUpdateMetadata()
    {
        await WithDatabaseAsync(async s =>
        {
            var purchase = await AddPurchaseAsync(s, s.Alice);
            var created = await CreateAsync(s, purchase, 5);
            var hidden = await ModerateAsync(s, created.ReviewId, ReviewStatus.Hidden, "  Inappropriate content  ");
            Assert.Equal(ReviewStatus.Hidden, hidden.Status);
            Assert.Equal("Inappropriate content", hidden.ModerationReason);
            Assert.Equal(s.Admin.Id, hidden.ModeratedByUserId);
            Assert.NotNull(hidden.ModeratedAtUtc);
            Assert.Equal(DateTimeKind.Utc, hidden.ModeratedAtUtc.GetValueOrDefault().Kind);
            Assert.Equal(hidden.ModeratedAtUtc, hidden.UpdatedAtUtc);
            Assert.Equal(created.CreatedAtUtc, hidden.CreatedAtUtc);
            Assert.Equal(s.Alice.Id, hidden.UserId);
            Assert.Equal(purchase.Item.Id, hidden.OrderItemId);
            Assert.Equal(purchase.Order.Id, hidden.OrderId);
            Assert.Equal(purchase.Order.OrderCode, hidden.OrderCode);
            Assert.Equal("Purchased Rose", hidden.ProductName);
            Assert.Equal(5, hidden.Rating); Assert.Equal("Review text", hidden.Comment);
            var row = await ReadAsync(s, created.ReviewId);
            Assert.Equal(hidden.ModerationReason, row.ModerationReason);
            Assert.Equal(hidden.ModeratedAtUtc, row.ModeratedAt);
            Assert.Empty((await PublicAsync(s)).Items);
            await ExpectAsync(() => ModerateAsync(s, created.ReviewId, ReviewStatus.Hidden, "Another reason"),
                BusinessErrorType.Conflict, "INVALID_REVIEW_STATUS_TRANSITION");
            Assert.Equal(row.ModeratedAt, (await ReadAsync(s, created.ReviewId)).ModeratedAt);
            var restored = await ModerateAsync(s, created.ReviewId, ReviewStatus.Published, "  ");
            Assert.Equal(ReviewStatus.Published, restored.Status); Assert.Null(restored.ModerationReason);
            Assert.Equal(s.Admin.Id, restored.ModeratedByUserId); Assert.NotNull(restored.ModeratedAtUtc);
            Assert.Equal(restored.ModeratedAtUtc, restored.UpdatedAtUtc);
            Assert.Equal(created.Rating, restored.Rating); Assert.Equal(created.Comment, restored.Comment);
            var persisted = await ReadAsync(s, created.ReviewId);
            Assert.Equal(ReviewStatus.Published, persisted.Status); Assert.Null(persisted.ModerationReason);
            Assert.Equal(restored.ModeratedAtUtc, persisted.ModeratedAt);
            Assert.Equal(created.ReviewId, Assert.Single((await PublicAsync(s)).Items).ReviewId);
            await ExpectAsync(() => ModerateAsync(s, created.ReviewId, ReviewStatus.Published),
                BusinessErrorType.Conflict, "INVALID_REVIEW_STATUS_TRANSITION");
            Assert.Equal(persisted.UpdatedAt, (await ReadAsync(s, created.ReviewId)).UpdatedAt);
            Assert.Equal(OrderStatus.Delivered, await s.Db.Orders.Where(x => x.Id == purchase.Order.Id).Select(x => x.Status).SingleAsync());
            Assert.Equal(PaymentStatus.Paid, await s.Db.Payments.Where(x => x.OrderId == purchase.Order.Id).Select(x => x.Status).SingleAsync());
            Assert.Equal(8, await s.Db.Products.Where(x => x.Id == s.Product.Id).Select(x => x.StockQuantity).SingleAsync());
        });
    }

    [Fact]
    public async Task AdminCommandsAndQueries_ShouldRequireActiveAdminAndValidateInputs()
    {
        await WithDatabaseAsync(async s =>
        {
            var created = await CreateAsync(s, await AddPurchaseAsync(s, s.Alice), 5);
            foreach (var id in new[] { s.Alice.Id, Guid.NewGuid() })
            {
                await ExpectAsync(() => ModerateAsync(s, created.ReviewId, ReviewStatus.Hidden, "Reason", id),
                    BusinessErrorType.Unauthorized, "ADMIN_ACCESS_REQUIRED");
                await ExpectAsync(() => QueryAsync(s, q => q.GetPageAsync(id)), BusinessErrorType.Unauthorized, "ADMIN_ACCESS_REQUIRED");
            }
            await Assert.ThrowsAsync<ValidationException>(() => ModerateAsync(s, created.ReviewId, ReviewStatus.Hidden, "Reason", Guid.Empty));
            await Assert.ThrowsAsync<ValidationException>(() => ModerateAsync(s, Guid.Empty, ReviewStatus.Hidden, "Reason"));
            await Assert.ThrowsAsync<ValidationException>(() => ModerateAsync(s, created.ReviewId, ReviewStatus.Hidden, "  "));
            await Assert.ThrowsAsync<ValidationException>(() => ModerateAsync(s, created.ReviewId, ReviewStatus.Published, "Reason"));
            await Assert.ThrowsAsync<ValidationException>(() => ModerateAsync(s, created.ReviewId, ReviewStatus.Deleted));
            await Assert.ThrowsAsync<ValidationException>(() => ModerateAsync(s, created.ReviewId, null));
            await ExpectAsync(() => ModerateAsync(s, Guid.NewGuid(), ReviewStatus.Hidden, "Reason"), BusinessErrorType.NotFound, "REVIEW_NOT_FOUND");
            await Assert.ThrowsAsync<ValidationException>(() => QueryAsync(s, q => q.GetPageAsync(Guid.Empty)));
            await Assert.ThrowsAsync<ValidationException>(() => QueryAsync(s, q => q.GetPageAsync(s.Admin.Id, productId: Guid.Empty)));
            await Assert.ThrowsAsync<ValidationException>(() => QueryAsync(s, q => q.GetPageAsync(s.Admin.Id, userId: Guid.Empty)));
            await Assert.ThrowsAsync<ValidationException>(() => QueryAsync(s, q => q.GetPageAsync(s.Admin.Id, status: (ReviewStatus)99)));
            await Assert.ThrowsAsync<ValidationException>(() => QueryAsync(s, q => q.GetPageAsync(s.Admin.Id, rating: 6)));
            await Assert.ThrowsAsync<ValidationException>(() => QueryAsync(s, q => q.GetPageAsync(s.Admin.Id, page: 0)));
            await Assert.ThrowsAsync<ValidationException>(() => QueryAsync(s, q => q.GetPageAsync(s.Admin.Id, pageSize: 51)));
            await Assert.ThrowsAsync<ValidationException>(() => QueryAsync(s, q => q.GetPageAsync(s.Admin.Id, page: int.MaxValue, pageSize: 50)));
            await s.Db.Users.Where(x => x.Id == s.Admin.Id).ExecuteUpdateAsync(p => p.SetProperty(x => x.IsActive, false));
            await ExpectAsync(() => ModerateAsync(s, created.ReviewId, ReviewStatus.Hidden, "Reason"), BusinessErrorType.Unauthorized, "ADMIN_ACCESS_REQUIRED");
            await ExpectAsync(() => QueryAsync(s, q => q.GetPageAsync(s.Admin.Id)), BusinessErrorType.Unauthorized, "ADMIN_ACCESS_REQUIRED");
            var row = await ReadAsync(s, created.ReviewId);
            Assert.Equal(ReviewStatus.Published, row.Status); Assert.Null(row.ModeratedAt); Assert.Null(row.UpdatedAt);
        });
    }

    [Theory]
    [InlineData(ReviewStatus.Hidden)]
    [InlineData(ReviewStatus.Published)]
    public async Task Moderate_DeletedReview_ShouldNeverRestoreOrHide(ReviewStatus target)
    {
        await WithDatabaseAsync(async s =>
        {
            var created = await CreateAsync(s, await AddPurchaseAsync(s, s.Alice), 5);
            var hidden = await ModerateAsync(s, created.ReviewId, ReviewStatus.Hidden, "Original reason");
            await DeleteAsync(s, created.ReviewId);
            var before = await ReadAsync(s, created.ReviewId);
            await ExpectAsync(() => ModerateAsync(s, created.ReviewId, target, target == ReviewStatus.Hidden ? "New reason" : null),
                BusinessErrorType.Conflict, "INVALID_REVIEW_STATUS_TRANSITION");
            var after = await ReadAsync(s, created.ReviewId);
            Assert.Equal(ReviewStatus.Deleted, after.Status); Assert.Equal(hidden.ModerationReason, after.ModerationReason);
            Assert.Equal(before.ModeratedAt, after.ModeratedAt); Assert.Equal(before.UpdatedAt, after.UpdatedAt);
        });
    }

    [Fact]
    public async Task Query_ShouldFilterBeforePagingIncludeDeletedAndInactiveAndUseStableOrder()
    {
        await WithDatabaseAsync(async s =>
        {
            var a = await CreateAsync(s, await AddPurchaseAsync(s, s.Alice), 5);
            var b = await CreateAsync(s, await AddPurchaseAsync(s, s.Alice), 5);
            var c = await CreateAsync(s, await AddPurchaseAsync(s, s.Alice), 3);
            var foreign = await CreateAsync(s, await AddPurchaseAsync(s, s.Bob), 5);
            await CreateAsync(s, await AddPurchaseAsync(s, s.Alice, s.OtherProduct), 5);
            await ModerateAsync(s, a.ReviewId, ReviewStatus.Hidden, "Reason A");
            await ModerateAsync(s, b.ReviewId, ReviewStatus.Hidden, "Reason B");
            await ModerateAsync(s, foreign.ReviewId, ReviewStatus.Hidden, "Other customer");
            await DeleteAsync(s, c.ReviewId);
            await s.Db.Products.Where(x => x.Id == s.Product.Id).ExecuteUpdateAsync(p => p.SetProperty(x => x.IsActive, false));
            Guid[] ids = [a.ReviewId, b.ReviewId];
            var tied = new DateTime(2026, 11, 1, 0, 0, 0, DateTimeKind.Utc);
            await s.Db.Reviews.Where(x => ids.Contains(x.Id)).ExecuteUpdateAsync(p => p.SetProperty(x => x.CreatedAt, tied));
            var expected = await s.Db.Reviews.Where(x => ids.Contains(x.Id)).OrderByDescending(x => x.CreatedAt)
                .ThenByDescending(x => x.Id).Select(x => x.Id).ToArrayAsync();
            var p1 = await QueryAsync(s, q => q.GetPageAsync(s.Admin.Id, s.Product.Id, s.Alice.Id, ReviewStatus.Hidden, 5, 1, 1));
            var p2 = await QueryAsync(s, q => q.GetPageAsync(s.Admin.Id, s.Product.Id, s.Alice.Id, ReviewStatus.Hidden, 5, 2, 1));
            var p3 = await QueryAsync(s, q => q.GetPageAsync(s.Admin.Id, s.Product.Id, s.Alice.Id, ReviewStatus.Hidden, 5, 3, 1));
            Assert.Equal(2, p1.TotalCount); Assert.Equal(2, p1.TotalPages);
            Assert.Equal(1, p1.Page); Assert.Equal(1, p1.PageSize);
            Assert.Equal(expected[0], Assert.Single(p1.Items).ReviewId); Assert.Equal(expected[1], Assert.Single(p2.Items).ReviewId);
            Assert.Empty(p3.Items); Assert.Equal(2, p3.TotalCount);
            Assert.All(p1.Items.Concat(p2.Items), x =>
            {
                Assert.Equal(s.Alice.Id, x.UserId); Assert.False(x.IsProductActive);
                Assert.Equal(s.Admin.Id, x.ModeratedByUserId); Assert.NotNull(x.ModerationReason);
                Assert.Equal("Purchased Rose", x.ProductName); Assert.Equal(DateTimeKind.Utc, x.CreatedAtUtc.Kind);
            });
            var all = await QueryAsync(s, q => q.GetPageAsync(s.Admin.Id, productId: s.Product.Id));
            Assert.Equal(4, all.TotalCount);
            Assert.Contains(all.Items, x => x.ReviewId == c.ReviewId && x.Status == ReviewStatus.Deleted);
            Assert.Contains(all.Items, x => x.ReviewId == foreign.ReviewId);
            var empty = await QueryAsync(s, q => q.GetPageAsync(s.Admin.Id, productId: Guid.NewGuid()));
            Assert.Empty(empty.Items); Assert.Equal(0, empty.TotalCount); Assert.Equal(0, empty.TotalPages);
        });
    }

    [Fact]
    public async Task Moderate_InvalidPurchaseLink_ShouldFailClosedAndExcludeFromQueries()
    {
        await WithDatabaseAsync(async s =>
        {
            var created = await CreateAsync(s, await AddPurchaseAsync(s, s.Alice), 5);
            await s.Db.Reviews.Where(x => x.Id == created.ReviewId).ExecuteUpdateAsync(p => p.SetProperty(x => x.ProductId, s.OtherProduct.Id));
            await ExpectAsync(() => ModerateAsync(s, created.ReviewId, ReviewStatus.Hidden, "Reason"),
                BusinessErrorType.Conflict, "REVIEW_PURCHASE_DATA_INVALID");
            Assert.Empty((await QueryAsync(s, q => q.GetPageAsync(s.Admin.Id, userId: s.Alice.Id))).Items);
            var row = await ReadAsync(s, created.ReviewId);
            Assert.Equal(ReviewStatus.Published, row.Status); Assert.Null(row.ModeratedAt);
        });
    }

    [Fact]
    public async Task Moderate_PaymentAnomaly_ShouldAllowHideButRejectRestoreUntilRepaired()
    {
        await WithDatabaseAsync(async s =>
        {
            var purchase = await AddPurchaseAsync(s, s.Alice);
            var created = await CreateAsync(s, purchase, 5);
            var payments = s.Db.Payments.Where(x => x.OrderId == purchase.Order.Id);
            var paidAt = await payments.Select(x => x.PaidAt).SingleAsync();
            await payments.ExecuteUpdateAsync(p => p.SetProperty(x => x.PaidAt, (DateTime?)null));
            await ModerateAsync(s, created.ReviewId, ReviewStatus.Hidden, "Investigate payment");
            var before = await ReadAsync(s, created.ReviewId);
            await ExpectAsync(() => ModerateAsync(s, created.ReviewId, ReviewStatus.Published), BusinessErrorType.Conflict, "ORDER_PAYMENT_STATE_INVALID");
            var after = await ReadAsync(s, created.ReviewId);
            Assert.Equal(ReviewStatus.Hidden, after.Status); Assert.Equal(before.ModeratedAt, after.ModeratedAt);
            Assert.Equal(before.ModerationReason, after.ModerationReason);
            await payments.ExecuteUpdateAsync(p => p.SetProperty(x => x.PaidAt, paidAt));
            Assert.Equal(ReviewStatus.Published, (await ModerateAsync(s, created.ReviewId, ReviewStatus.Published)).Status);
        });
    }

    [Fact]
    public async Task Moderate_ConcurrentHideAndCustomerEdit_ShouldPreserveBothChanges()
    {
        await WithDatabaseAsync(async s =>
        {
            var created = await CreateAsync(s, await AddPurchaseAsync(s, s.Alice), 5);
            var gate = new TwoPartyGate();
            async Task<AdminReviewDto> Hide() { await gate.ArriveAsync(); return await ModerateAsync(s, created.ReviewId, ReviewStatus.Hidden, "Reason"); }
            async Task<CustomerReviewDto> Edit()
            {
                await gate.ArriveAsync();
                using var scope = s.Factory.Services.CreateScope();
                return await scope.ServiceProvider.GetRequiredService<IReviewService>().UpdateAsync(s.Alice.Id, created.ReviewId,
                    new UpdateReviewDto { Rating = 2, Comment = "Edited" });
            }
            var hide = Hide(); var edit = Edit(); await Task.WhenAll(hide, edit);
            var row = await ReadAsync(s, created.ReviewId);
            Assert.Equal(ReviewStatus.Hidden, row.Status); Assert.Equal("Reason", row.ModerationReason);
            Assert.Equal(s.Admin.Id, row.ModeratedByUserId); Assert.Equal(2, row.Rating); Assert.Equal("Edited", row.Comment);
            Assert.Empty((await PublicAsync(s)).Items);
        });
    }

    [Fact]
    public async Task Moderate_ConcurrentRestoreAndCustomerDelete_ShouldNeverResurrectReview()
    {
        await WithDatabaseAsync(async s =>
        {
            var created = await CreateAsync(s, await AddPurchaseAsync(s, s.Alice), 5);
            await ModerateAsync(s, created.ReviewId, ReviewStatus.Hidden, "Reason");
            var gate = new TwoPartyGate();
            async Task<BusinessException?> Restore()
            {
                await gate.ArriveAsync();
                try { await ModerateAsync(s, created.ReviewId, ReviewStatus.Published); return null; }
                catch (BusinessException ex) { return ex; }
            }
            async Task Delete() { await gate.ArriveAsync(); await DeleteAsync(s, created.ReviewId); }
            var restore = Restore(); var delete = Delete(); await Task.WhenAll(restore, delete);
            var error = await restore;
            var row = await ReadAsync(s, created.ReviewId);
            Assert.Equal(ReviewStatus.Deleted, row.Status);
            if (error is null) Assert.Null(row.ModerationReason);
            else
            {
                Assert.Equal(BusinessErrorType.Conflict, error.ErrorType);
                Assert.Equal("INVALID_REVIEW_STATUS_TRANSITION", error.Message);
                Assert.Equal("Reason", row.ModerationReason);
            }
            Assert.Empty((await PublicAsync(s)).Items);
        });
    }

    [Fact]
    public async Task Moderate_TwoConcurrentHideRequests_ShouldCommitExactlyOneReason()
    {
        await WithDatabaseAsync(async s =>
        {
            var created = await CreateAsync(s, await AddPurchaseAsync(s, s.Alice), 5);
            var gate = new TwoPartyGate();
            async Task<(AdminReviewDto? Result, BusinessException? Error)> Attempt(string reason)
            {
                await gate.ArriveAsync();
                try { return (await ModerateAsync(s, created.ReviewId, ReviewStatus.Hidden, reason), null); }
                catch (BusinessException ex) { return (null, ex); }
            }
            var results = await Task.WhenAll(Attempt("First"), Attempt("Second"));
            var winner = Assert.IsType<AdminReviewDto>(Assert.Single(results, x => x.Result is not null).Result);
            var loser = Assert.IsType<BusinessException>(Assert.Single(results, x => x.Error is not null).Error);
            Assert.Equal(BusinessErrorType.Conflict, loser.ErrorType); Assert.Equal("INVALID_REVIEW_STATUS_TRANSITION", loser.Message);
            var row = await ReadAsync(s, created.ReviewId);
            Assert.Equal(winner.ModerationReason, row.ModerationReason); Assert.Equal(ReviewStatus.Hidden, row.Status);
            Assert.Equal(winner.ModeratedAtUtc, row.ModeratedAt);
        });
    }

    private static async Task<AdminReviewDto> ModerateAsync(State s, Guid id, ReviewStatus? target, string? reason = null, Guid? admin = null)
    {
        using var scope = s.Factory.Services.CreateScope();
        return await scope.ServiceProvider.GetRequiredService<IAdminReviewService>().UpdateStatusAsync(admin ?? s.Admin.Id, id,
            new UpdateReviewStatusDto { Status = target, ModerationReason = reason });
    }

    private static async Task<T> QueryAsync<T>(State s, Func<IAdminReviewQueryService, Task<T>> action)
    {
        using var scope = s.Factory.Services.CreateScope();
        var result = await action(scope.ServiceProvider.GetRequiredService<IAdminReviewQueryService>());
        Assert.Empty(scope.ServiceProvider.GetRequiredService<FlowerShopDbContext>().ChangeTracker.Entries());
        return result;
    }

    private static async Task<ReviewPageDto<ReviewDto>> PublicAsync(State s)
    {
        using var scope = s.Factory.Services.CreateScope();
        return await scope.ServiceProvider.GetRequiredService<IReviewQueryService>().GetPublicPageAsync(s.Product.Id);
    }

    private static async Task<CustomerReviewDto> CreateAsync(State s, Purchase purchase, int rating)
    {
        using var scope = s.Factory.Services.CreateScope();
        return await scope.ServiceProvider.GetRequiredService<IReviewService>().CreateAsync(purchase.Order.UserId,
            new CreateReviewDto { OrderItemId = purchase.Item.Id, Rating = rating, Comment = "Review text" });
    }

    private static async Task DeleteAsync(State s, Guid id)
    {
        using var scope = s.Factory.Services.CreateScope();
        await scope.ServiceProvider.GetRequiredService<IReviewService>().DeleteAsync(s.Alice.Id, id);
    }

    private static Task<Review> ReadAsync(State s, Guid id) => s.Db.Reviews.AsNoTracking().SingleAsync(x => x.Id == id);

    private static async Task ExpectAsync(Func<Task> action, BusinessErrorType type, string code)
    {
        var error = await Assert.ThrowsAsync<BusinessException>(action);
        Assert.Equal(type, error.ErrorType); Assert.Equal(code, error.Message);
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

    private static async Task<Purchase> AddPurchaseAsync(State s, User owner, Product? product = null)
    {
        var item = new OrderItem { ProductId = (product ?? s.Product).Id, ProductName = "Purchased Rose", Quantity = 2, UnitPrice = 250000m };
        var order = new Order { UserId = owner.Id, OrderCode = $"RA-{Guid.NewGuid():N}", Status = OrderStatus.Delivered,
            RecipientName = "Admin review test", RecipientPhone = "0900000000", ShippingAddressLine = "Test Street",
            ShippingWard = "Ward", ShippingDistrict = "District", ShippingProvince = "Da Nang", ShippingCountryCode = "VN",
            Subtotal = 500000m, TotalAmount = 500000m, Items = [item], Payments = [new Payment
            { Method = PaymentMethod.CashOnDelivery, Status = PaymentStatus.Paid, Amount = 500000m, Currency = "VND", PaidAt = DateTime.UtcNow }] };
        s.Db.Orders.Add(order); await s.Db.SaveChangesAsync(); s.Db.ChangeTracker.Clear();
        return new Purchase(order, item);
    }

    private static async Task WithDatabaseAsync(Func<State, Task> action)
    {
        var connection = Environment.GetEnvironmentVariable("FLOWERSHOP_TEST_CONNECTION_STRING")
            ?? throw new InvalidOperationException("Missing FLOWERSHOP_TEST_CONNECTION_STRING.");
        using var factory = new TestApiFactory(connection);
        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<FlowerShopDbContext>();
        Assert.Contains("20261130052813_AddReviewModerationSupport", await db.Database.GetAppliedMigrationsAsync());
        User NewUser(UserRole role) => new() { FullName = "Private review test", Email = $"ra-{Guid.NewGuid():N}@example.invalid",
            PasswordHash = "not-used-for-login", IsActive = true, Role = role };
        var alice = NewUser(UserRole.Customer); var bob = NewUser(UserRole.Customer); var admin = NewUser(UserRole.Admin);
        var category = new Category { Name = "Admin review test", Slug = $"ra-cat-{Guid.NewGuid():N}" };
        Product NewProduct() => new() { CategoryId = category.Id, Name = "Current Rose", Slug = $"ra-product-{Guid.NewGuid():N}",
            Price = 250000m, StockQuantity = 8, IsActive = true };
        var product = NewProduct(); var other = NewProduct();
        Guid[] userIds = [alice.Id, bob.Id, admin.Id];
        try
        {
            db.AddRange(alice, bob, admin, category, product, other);
            await db.SaveChangesAsync(); db.ChangeTracker.Clear();
            await action(new State(factory, db, alice, bob, admin, product, other));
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

    private sealed record Purchase(Order Order, OrderItem Item);
    private sealed record State(TestApiFactory Factory, FlowerShopDbContext Db, User Alice, User Bob, User Admin,
        Product Product, Product OtherProduct);
}
