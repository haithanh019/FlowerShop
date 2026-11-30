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

public sealed class ReviewQueryServiceTests
{
    [Fact]
    public async Task Public_ShouldFilterBeforePagingAndUseStableSortWithoutPrivateData()
    {
        await WithDatabaseAsync(async s =>
        {
            var a = await AddPurchaseAsync(s, s.Alice);
            var b = await AddPurchaseAsync(s, s.Bob);
            var c = await AddPurchaseAsync(s, s.Alice);
            var hidden = await AddPurchaseAsync(s, s.Bob);
            var deleted = await AddPurchaseAsync(s, s.Alice);
            var other = await AddPurchaseAsync(s, s.Alice, s.OtherProduct);
            var first = await CreateAsync(s, a, 5);
            var second = await CreateAsync(s, b, 5);
            var third = await CreateAsync(s, c, 3);
            var h = await CreateAsync(s, hidden, 5);
            var d = await CreateAsync(s, deleted, 5);
            await CreateAsync(s, other, 5);
            await HideAsync(s, h.ReviewId);
            await DeleteAsync(s, deleted, d.ReviewId);
            var tied = new DateTime(2026, 11, 1, 0, 0, 0, DateTimeKind.Utc);
            var ids = new[] { first.ReviewId, second.ReviewId, third.ReviewId };
            await s.Db.Reviews.Where(x => ids.Contains(x.Id)).ExecuteUpdateAsync(p => p.SetProperty(x => x.CreatedAt, tied));
            var expected = await s.Db.Reviews.Where(x => ids.Contains(x.Id) && x.Rating == 5)
                .OrderByDescending(x => x.CreatedAt).ThenByDescending(x => x.Id).Select(x => x.Id).ToArrayAsync();
            var p1 = await QueryAsync(s, q => q.GetPublicPageAsync(s.Product.Id, 5, 1, 1));
            var p2 = await QueryAsync(s, q => q.GetPublicPageAsync(s.Product.Id, 5, 2, 1));
            var p3 = await QueryAsync(s, q => q.GetPublicPageAsync(s.Product.Id, 5, 3, 1));
            Assert.Equal(2, p1.TotalCount); Assert.Equal(2, p1.TotalPages);
            Assert.Equal(1, p1.Page); Assert.Equal(1, p1.PageSize);
            Assert.Equal(expected[0], Assert.Single(p1.Items).ReviewId);
            Assert.Equal(expected[1], Assert.Single(p2.Items).ReviewId);
            Assert.Empty(p3.Items); Assert.Equal(2, p3.TotalCount);
            Assert.All(p1.Items.Concat(p2.Items), x =>
            {
                Assert.Equal(5, x.Rating); Assert.Equal("Customer", x.ReviewerLabel);
                Assert.Equal(DateTimeKind.Utc, x.CreatedAtUtc.Kind); Assert.Equal("Review text", x.Comment);
            });
            var all = await QueryAsync(s, q => q.GetPublicPageAsync(s.Product.Id));
            Assert.Equal(3, all.TotalCount);
            Assert.DoesNotContain(all.Items, x => x.ReviewId == h.ReviewId || x.ReviewId == d.ReviewId);
        });
    }

    [Fact]
    public async Task Public_InactiveOrMissingProduct_ShouldReturnNotFound()
    {
        await WithDatabaseAsync(async s =>
        {
            var empty = await QueryAsync(s, q => q.GetPublicPageAsync(s.Product.Id));
            Assert.Empty(empty.Items); Assert.Equal(0, empty.TotalCount); Assert.Equal(0, empty.TotalPages);
            await CreateAsync(s, await AddPurchaseAsync(s, s.Alice), 5);
            await s.Db.Products.Where(x => x.Id == s.Product.Id).ExecuteUpdateAsync(p => p.SetProperty(x => x.IsActive, false));
            await ExpectAsync(() => QueryAsync(s, q => q.GetPublicPageAsync(s.Product.Id)), BusinessErrorType.NotFound, "PRODUCT_NOT_FOUND");
            await ExpectAsync(() => QueryAsync(s, q => q.GetPublicPageAsync(Guid.NewGuid())), BusinessErrorType.NotFound, "PRODUCT_NOT_FOUND");
        });
    }

    [Fact]
    public async Task History_ShouldIncludeAllOwnedStatusesAndPurchasedSnapshotEvenIfProductInactive()
    {
        await WithDatabaseAsync(async s =>
        {
            var a = await AddPurchaseAsync(s, s.Alice);
            var b = await AddPurchaseAsync(s, s.Alice);
            var c = await AddPurchaseAsync(s, s.Alice);
            var p = await CreateAsync(s, a, 5);
            var h = await CreateAsync(s, b, 4);
            var d = await CreateAsync(s, c, 3);
            var foreign = await CreateAsync(s, await AddPurchaseAsync(s, s.Bob), 1);
            await HideAsync(s, h.ReviewId); await DeleteAsync(s, c, d.ReviewId);
            await s.Db.Products.Where(x => x.Id == s.Product.Id).ExecuteUpdateAsync(set => set
                .SetProperty(x => x.IsActive, false).SetProperty(x => x.Name, "Renamed product"));
            var all = await QueryAsync(s, q => q.GetMyPageAsync(s.Alice.Id));
            Assert.Equal(3, all.TotalCount);
            Assert.Contains(all.Items, x => x.ReviewId == p.ReviewId && x.Status == ReviewStatus.Published);
            Assert.Contains(all.Items, x => x.ReviewId == d.ReviewId && x.Status == ReviewStatus.Deleted);
            Assert.DoesNotContain(all.Items, x => x.ReviewId == foreign.ReviewId);
            Assert.All(all.Items, x => { Assert.False(x.IsProductActive); Assert.Equal("Purchased Rose", x.ProductName); });
            var onlyHidden = await QueryAsync(s, q => q.GetMyPageAsync(s.Alice.Id, ReviewStatus.Hidden, 1, 1));
            var row = Assert.Single(onlyHidden.Items);
            Assert.Equal(1, onlyHidden.TotalCount); Assert.Equal(h.ReviewId, row.ReviewId);
            Assert.Equal("Moderated", row.ModerationReason); Assert.Equal(b.Item.Id, row.OrderItemId);
            Assert.Equal(b.Order.Id, row.OrderId); Assert.Equal(b.Order.OrderCode, row.OrderCode);
            Assert.Equal(DateTimeKind.Utc, row.CreatedAtUtc.Kind);
        });
    }

    [Fact]
    public async Task Eligible_ShouldExcludeEveryReviewedStateAndForeignItemsAndAllowInactiveProducts()
    {
        await WithDatabaseAsync(async s =>
        {
            var a = await AddPurchaseAsync(s, s.Alice);
            var b = await AddPurchaseAsync(s, s.Alice);
            var c = await AddPurchaseAsync(s, s.Alice);
            var eligible = await AddPurchaseAsync(s, s.Alice, s.OtherProduct);
            var eligible2 = await AddPurchaseAsync(s, s.Alice);
            await AddPurchaseAsync(s, s.Bob);
            await CreateAsync(s, a, 5);
            var h = await CreateAsync(s, b, 4); await HideAsync(s, h.ReviewId);
            var d = await CreateAsync(s, c, 3); await DeleteAsync(s, c, d.ReviewId);
            await s.Db.Products.Where(x => x.Id == s.OtherProduct.Id).ExecuteUpdateAsync(p => p.SetProperty(x => x.IsActive, false));
            var first = await QueryAsync(s, q => q.GetEligibleItemsAsync(s.Alice.Id, 1, 1));
            var second = await QueryAsync(s, q => q.GetEligibleItemsAsync(s.Alice.Id, 2, 1));
            Assert.Equal(2, first.TotalCount); Assert.Equal(2, first.TotalPages);
            var rows = first.Items.Concat(second.Items).ToArray();
            var inactive = Assert.Single(rows, x => x.OrderItemId == eligible.Item.Id);
            Assert.False(inactive.IsProductActive); Assert.Equal(eligible.Order.Id, inactive.OrderId);
            Assert.Equal(2, inactive.Quantity); Assert.Equal("Purchased Rose", inactive.ProductName);
            Assert.Single(rows, x => x.OrderItemId == eligible2.Item.Id);
            await CreateAsync(s, eligible, 5);
            var after = await QueryAsync(s, q => q.GetEligibleItemsAsync(s.Alice.Id));
            Assert.Equal(eligible2.Item.Id, Assert.Single(after.Items).OrderItemId);
            Assert.Equal(1, after.TotalCount);
        });
    }

    [Theory]
    [InlineData("pending")]
    [InlineData("unpaid")]
    [InlineData("missing-paid-at")]
    [InlineData("wrong-currency")]
    [InlineData("wrong-method")]
    [InlineData("wrong-amount")]
    [InlineData("missing-payment")]
    [InlineData("extra-payment")]
    [InlineData("wrong-subtotal")]
    public async Task Eligible_InvalidPurchase_ShouldBeExcludedBeforeCountAndPaging(string anomaly)
    {
        await WithDatabaseAsync(async s =>
        {
            var bad = await AddPurchaseAsync(s, s.Alice);
            var good = await AddPurchaseAsync(s, s.Alice);
            var orders = s.Db.Orders.Where(x => x.Id == bad.Order.Id);
            var payments = s.Db.Payments.Where(x => x.OrderId == bad.Order.Id);
            switch (anomaly)
            {
                case "pending": await orders.ExecuteUpdateAsync(p => p.SetProperty(x => x.Status, OrderStatus.Pending)); break;
                case "unpaid": await payments.ExecuteUpdateAsync(p => p.SetProperty(x => x.Status, PaymentStatus.Pending)); break;
                case "missing-paid-at": await payments.ExecuteUpdateAsync(p => p.SetProperty(x => x.PaidAt, (DateTime?)null)); break;
                case "wrong-currency": await payments.ExecuteUpdateAsync(p => p.SetProperty(x => x.Currency, "vnd")); break;
                case "wrong-method": await payments.ExecuteUpdateAsync(p => p.SetProperty(x => x.Method, PaymentMethod.BankTransfer)); break;
                case "wrong-amount": await payments.ExecuteUpdateAsync(p => p.SetProperty(x => x.Amount, 1m)); break;
                case "missing-payment": await payments.ExecuteDeleteAsync(); break;
                case "extra-payment":
                    s.Db.Payments.Add(new Payment { OrderId = bad.Order.Id, Method = PaymentMethod.CashOnDelivery,
                        Status = PaymentStatus.Pending, Amount = 500000m, Currency = "VND" });
                    await s.Db.SaveChangesAsync(); s.Db.ChangeTracker.Clear(); break;
                case "wrong-subtotal": await orders.ExecuteUpdateAsync(p => p.SetProperty(x => x.Subtotal, 600000m)
                    .SetProperty(x => x.TotalAmount, 600000m));
                    await payments.ExecuteUpdateAsync(p => p.SetProperty(x => x.Amount, 600000m)); break;
                default: throw new InvalidOperationException(anomaly);
            }
            var page = await QueryAsync(s, q => q.GetEligibleItemsAsync(s.Alice.Id, 1, 1));
            Assert.Equal(1, page.TotalCount); Assert.Equal(good.Item.Id, Assert.Single(page.Items).OrderItemId);
        });
    }

    [Fact]
    public async Task Queries_ShouldRejectForeignOrInconsistentReviewLinks()
    {
        await WithDatabaseAsync(async s =>
        {
            var a = await AddPurchaseAsync(s, s.Alice);
            var b = await AddPurchaseAsync(s, s.Alice);
            var first = await CreateAsync(s, a, 5);
            var second = await CreateAsync(s, b, 5);
            await s.Db.Reviews.Where(x => x.Id == first.ReviewId).ExecuteUpdateAsync(p => p.SetProperty(x => x.UserId, s.Bob.Id));
            await s.Db.Reviews.Where(x => x.Id == second.ReviewId).ExecuteUpdateAsync(p => p.SetProperty(x => x.ProductId, s.OtherProduct.Id));
            Assert.Empty((await QueryAsync(s, q => q.GetPublicPageAsync(s.Product.Id))).Items);
            Assert.Empty((await QueryAsync(s, q => q.GetPublicPageAsync(s.OtherProduct.Id))).Items);
            Assert.Empty((await QueryAsync(s, q => q.GetMyPageAsync(s.Alice.Id))).Items);
            Assert.Empty((await QueryAsync(s, q => q.GetMyPageAsync(s.Bob.Id))).Items);
            Assert.Empty((await QueryAsync(s, q => q.GetEligibleItemsAsync(s.Alice.Id))).Items);
        });
    }

    [Fact]
    public async Task CustomerQueries_ShouldRequireActiveCustomerAndValidateParameters()
    {
        await WithDatabaseAsync(async s =>
        {
            foreach (var id in new[] { s.Admin.Id, Guid.NewGuid() })
            {
                await ExpectAsync(() => QueryAsync(s, q => q.GetMyPageAsync(id)), BusinessErrorType.Unauthorized, "CUSTOMER_ACCESS_REQUIRED");
                await ExpectAsync(() => QueryAsync(s, q => q.GetEligibleItemsAsync(id)), BusinessErrorType.Unauthorized, "CUSTOMER_ACCESS_REQUIRED");
            }
            await Assert.ThrowsAsync<ValidationException>(() => QueryAsync(s, q => q.GetMyPageAsync(Guid.Empty)));
            await Assert.ThrowsAsync<ValidationException>(() => QueryAsync(s, q => q.GetMyPageAsync(s.Alice.Id, (ReviewStatus)99)));
            await Assert.ThrowsAsync<ValidationException>(() => QueryAsync(s, q => q.GetPublicPageAsync(Guid.Empty)));
            await Assert.ThrowsAsync<ValidationException>(() => QueryAsync(s, q => q.GetPublicPageAsync(s.Product.Id, 0)));
            await Assert.ThrowsAsync<ValidationException>(() => QueryAsync(s, q => q.GetPublicPageAsync(s.Product.Id, 6)));
            await Assert.ThrowsAsync<ValidationException>(() => QueryAsync(s, q => q.GetPublicPageAsync(s.Product.Id, page: 0)));
            await Assert.ThrowsAsync<ValidationException>(() => QueryAsync(s, q => q.GetMyPageAsync(s.Alice.Id, pageSize: 51)));
            await Assert.ThrowsAsync<ValidationException>(() => QueryAsync(s, q => q.GetEligibleItemsAsync(s.Alice.Id, int.MaxValue, 50)));
            await Assert.ThrowsAsync<ValidationException>(() => QueryAsync(s, q => q.GetEligibleItemsAsync(s.Alice.Id, pageSize: 0)));
            await s.Db.Users.Where(x => x.Id == s.Alice.Id).ExecuteUpdateAsync(p => p.SetProperty(x => x.IsActive, false));
            await ExpectAsync(() => QueryAsync(s, q => q.GetMyPageAsync(s.Alice.Id)), BusinessErrorType.Unauthorized, "CUSTOMER_ACCESS_REQUIRED");
            await ExpectAsync(() => QueryAsync(s, q => q.GetEligibleItemsAsync(s.Alice.Id)), BusinessErrorType.Unauthorized, "CUSTOMER_ACCESS_REQUIRED");
        });
    }

    private static async Task<T> QueryAsync<T>(State s, Func<IReviewQueryService, Task<T>> action)
    {
        using var scope = s.Factory.Services.CreateScope();
        var result = await action(scope.ServiceProvider.GetRequiredService<IReviewQueryService>());
        Assert.Empty(scope.ServiceProvider.GetRequiredService<FlowerShopDbContext>().ChangeTracker.Entries());
        return result;
    }

    private static async Task<CustomerReviewDto> CreateAsync(State s, Purchase purchase, int rating)
    {
        using var scope = s.Factory.Services.CreateScope();
        return await scope.ServiceProvider.GetRequiredService<IReviewService>().CreateAsync(purchase.Order.UserId,
            new CreateReviewDto { OrderItemId = purchase.Item.Id, Rating = rating, Comment = "Review text" });
    }

    private static async Task DeleteAsync(State s, Purchase purchase, Guid id)
    {
        using var scope = s.Factory.Services.CreateScope();
        await scope.ServiceProvider.GetRequiredService<IReviewService>().DeleteAsync(purchase.Order.UserId, id);
    }

    // Seed moderation state directly until Admin Review Commands are implemented in 5.11.6.
    private static async Task HideAsync(State s, Guid id)
    {
        var now = DateTime.UtcNow;
        await s.Db.Reviews.Where(x => x.Id == id).ExecuteUpdateAsync(p => p
            .SetProperty(x => x.Status, ReviewStatus.Hidden).SetProperty(x => x.ModerationReason, "Moderated")
            .SetProperty(x => x.ModeratedByUserId, s.Admin.Id).SetProperty(x => x.ModeratedAt, now));
    }

    private static async Task ExpectAsync(Func<Task> action, BusinessErrorType type, string code)
    {
        var error = await Assert.ThrowsAsync<BusinessException>(action);
        Assert.Equal(type, error.ErrorType); Assert.Equal(code, error.Message);
    }

    private static async Task<Purchase> AddPurchaseAsync(State s, User owner, Product? product = null)
    {
        var item = new OrderItem { ProductId = (product ?? s.Product).Id, ProductName = "Purchased Rose", Quantity = 2, UnitPrice = 250000m };
        var order = new Order { UserId = owner.Id, OrderCode = $"RQ-{Guid.NewGuid():N}", Status = OrderStatus.Delivered,
            RecipientName = "Review query test", RecipientPhone = "0900000000", ShippingAddressLine = "Test Street",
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
        User NewUser(UserRole role) => new() { FullName = "Private review test", Email = $"rq-{Guid.NewGuid():N}@example.invalid",
            PasswordHash = "not-used-for-login", IsActive = true, Role = role };
        var alice = NewUser(UserRole.Customer); var bob = NewUser(UserRole.Customer); var admin = NewUser(UserRole.Admin);
        var category = new Category { Name = "Review query test", Slug = $"rq-cat-{Guid.NewGuid():N}" };
        Product NewProduct() => new() { CategoryId = category.Id, Name = "Current Rose", Slug = $"rq-product-{Guid.NewGuid():N}",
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
