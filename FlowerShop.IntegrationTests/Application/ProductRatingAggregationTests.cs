using System.ComponentModel.DataAnnotations;
using System.Net;
using System.Text.Json;
using FlowerShop.Application.Common.Exceptions;
using FlowerShop.Application.DTOs.Reviews;
using FlowerShop.Application.Interfaces.Queries;
using FlowerShop.Application.Interfaces.Services;
using FlowerShop.Domain.Entities;
using FlowerShop.Domain.Enums;
using FlowerShop.Infrastructure.Data;
using FlowerShop.IntegrationTests.Helpers;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Xunit;

namespace FlowerShop.IntegrationTests.Application;

public sealed class ProductRatingAggregationTests
{
    [Fact]
    public async Task Rating_ShouldFollowCustomerAndAdminReviewLifecycle()
    {
        await WithDatabaseAsync(async s =>
        {
            await AssertRatingAsync(s, s.Product, null, 0, [0, 0, 0, 0, 0]);
            var a = await CreateAsync(s, s.Product, 5);
            var b = await CreateAsync(s, s.Product, 4, s.Bob);
            await AssertRatingAsync(s, s.Product, 4.5m, 2, [0, 0, 0, 1, 1]);

            using (var scope = s.Factory.Services.CreateScope())
                await scope.ServiceProvider.GetRequiredService<IReviewService>().UpdateAsync(s.Alice.Id,
                    a.ReviewId, new UpdateReviewDto { Rating = 2, Comment = "Changed" });
            await AssertRatingAsync(s, s.Product, 3m, 2, [0, 1, 0, 1, 0]);

            await ModerateAsync(s, a.ReviewId, ReviewStatus.Hidden);
            await AssertRatingAsync(s, s.Product, 4m, 1, [0, 0, 0, 1, 0]);
            using (var scope = s.Factory.Services.CreateScope())
                await scope.ServiceProvider.GetRequiredService<IReviewService>().UpdateAsync(s.Alice.Id,
                    a.ReviewId, new UpdateReviewDto { Rating = 5 });
            await AssertRatingAsync(s, s.Product, 4m, 1, [0, 0, 0, 1, 0]);

            await ModerateAsync(s, a.ReviewId, ReviewStatus.Published);
            await AssertRatingAsync(s, s.Product, 4.5m, 2, [0, 0, 0, 1, 1]);
            using (var scope = s.Factory.Services.CreateScope())
                await scope.ServiceProvider.GetRequiredService<IReviewService>().DeleteAsync(s.Alice.Id, a.ReviewId);
            await AssertRatingAsync(s, s.Product, 4m, 1, [0, 0, 0, 1, 0]);
            await ModerateAsync(s, b.ReviewId, ReviewStatus.Hidden);
            await AssertRatingAsync(s, s.Product, null, 0, [0, 0, 0, 0, 0]);
            Assert.Equal(2, await s.Db.Reviews.CountAsync(x => x.ProductId == s.Product.Id));
        });
    }

    [Fact]
    public async Task Rating_ShouldExcludeCorruptLinksAndInactiveProducts()
    {
        await WithDatabaseAsync(async s =>
        {
            var valid = await CreateAsync(s, s.Product, 4);
            var wrongOwner = await CreateAsync(s, s.Product, 1);
            var wrongProduct = await CreateAsync(s, s.Product, 5);
            await s.Db.Reviews.Where(x => x.Id == wrongOwner.ReviewId)
                .ExecuteUpdateAsync(p => p.SetProperty(x => x.UserId, s.Bob.Id));
            await s.Db.Reviews.Where(x => x.Id == wrongProduct.ReviewId)
                .ExecuteUpdateAsync(p => p.SetProperty(x => x.ProductId, s.Other.Id));
            await AssertRatingAsync(s, s.Product, 4m, 1, [0, 0, 0, 1, 0]);
            await AssertRatingAsync(s, s.Other, null, 0, [0, 0, 0, 0, 0]);
            using var scope = s.Factory.Services.CreateScope();
            var products = scope.ServiceProvider.GetRequiredService<IProductQueryService>();
            var reviews = scope.ServiceProvider.GetRequiredService<IReviewQueryService>();
            Assert.Equal(valid.ReviewId, Assert.Single((await reviews.GetPublicPageAsync(s.Product.Id)).Items).ReviewId);
            await s.Db.Products.Where(x => x.Id == s.Product.Id)
                .ExecuteUpdateAsync(p => p.SetProperty(x => x.IsActive, false));
            Assert.Null(await products.GetByIdAsync(s.Product.Id));
            Assert.False(await products.QueryProducts().AnyAsync(x => x.Id == s.Product.Id));
            foreach (var id in new[] { s.Product.Id, Guid.NewGuid() })
            {
                var ex = await Assert.ThrowsAsync<BusinessException>(() => reviews.GetPublicSummaryAsync(id));
                Assert.Equal(BusinessErrorType.NotFound, ex.ErrorType);
                Assert.Equal("PRODUCT_NOT_FOUND", ex.Message);
            }
            await Assert.ThrowsAsync<ValidationException>(() => reviews.GetPublicSummaryAsync(Guid.Empty));
        });
    }

    [Fact]
    public async Task Rating_ShouldUseSameSqlRoundingInListDetailAndSummary()
    {
        await WithDatabaseAsync(async s =>
        {
            for (var i = 0; i < 7; i++) await CreateAsync(s, s.Product, 1);
            await CreateAsync(s, s.Product, 2);
            // Exact average 1.125; SQL Server ROUND gives 1.13.
            await AssertRatingAsync(s, s.Product, 1.13m, 8, [7, 1, 0, 0, 0]);
        });
    }

    [Fact]
    public async Task ProductOData_ShouldFilterOrderAndPageByRatingInSql()
    {
        await WithDatabaseAsync(async s =>
        {
            await CreateAsync(s, s.Product, 5);
            await CreateAsync(s, s.Product, 4);
            await CreateAsync(s, s.Other, 3);
            // Third product has no reviews. Isolate filters to this test category.
            using var client = s.Factory.CreateClient(new WebApplicationFactoryClientOptions
            { BaseAddress = new Uri("https://localhost"), AllowAutoRedirect = false });
            var filter = Uri.EscapeDataString($"CategoryId eq {s.Product.CategoryId} and AverageRating ge 3 and ReviewCount ge 1");
            const string order = "AverageRating%20desc,ReviewCount%20desc";
            using (var response = await client.GetAsync($"/odata/v1/Products?$filter={filter}&$orderby={order}&$top=1&$count=true"))
            {
                Assert.Equal(HttpStatusCode.OK, response.StatusCode);
                using var json = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
                Assert.Equal(2, json.RootElement.GetProperty("@odata.count").GetInt32());
                var row = Assert.Single(json.RootElement.GetProperty("value").EnumerateArray());
                Assert.Equal(s.Product.Id, row.GetProperty("Id").GetGuid());
                Assert.Equal(4.5m, row.GetProperty("AverageRating").GetDecimal());
                Assert.Equal(2, row.GetProperty("ReviewCount").GetInt32());
            }
            using (var response = await client.GetAsync($"/odata/v1/Products?$filter={filter}&$orderby={order}&$skip=1&$top=1"))
            {
                Assert.Equal(HttpStatusCode.OK, response.StatusCode);
                using var json = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
                var row = Assert.Single(json.RootElement.GetProperty("value").EnumerateArray());
                Assert.Equal(s.Other.Id, row.GetProperty("Id").GetGuid());
                Assert.Equal(3m, row.GetProperty("AverageRating").GetDecimal());
            }
            var emptyFilter = Uri.EscapeDataString($"CategoryId eq {s.Product.CategoryId} and ReviewCount eq 0 and AverageRating eq null");
            using (var response = await client.GetAsync($"/odata/v1/Products?$filter={emptyFilter}&$select=Id,AverageRating,ReviewCount"))
            {
                Assert.Equal(HttpStatusCode.OK, response.StatusCode);
                using var json = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
                var row = Assert.Single(json.RootElement.GetProperty("value").EnumerateArray());
                Assert.Equal(s.Empty.Id, row.GetProperty("Id").GetGuid());
                Assert.Equal(JsonValueKind.Null, row.GetProperty("AverageRating").ValueKind);
                Assert.Equal(0, row.GetProperty("ReviewCount").GetInt32());
            }
            using (var response = await client.GetAsync($"/odata/v1/Products({s.Product.Id})"))
            {
                Assert.Equal(HttpStatusCode.OK, response.StatusCode);
                using var json = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
                Assert.Equal(4.5m, json.RootElement.GetProperty("AverageRating").GetDecimal());
                Assert.Equal(2, json.RootElement.GetProperty("ReviewCount").GetInt32());
            }
        });
    }

    private static async Task AssertRatingAsync(State s, Product product, decimal? average, int count, int[] buckets)
    {
        using var scope = s.Factory.Services.CreateScope();
        var products = scope.ServiceProvider.GetRequiredService<IProductQueryService>();
        var reviews = scope.ServiceProvider.GetRequiredService<IReviewQueryService>();
        var summary = await reviews.GetPublicSummaryAsync(product.Id);
        Assert.Equal(product.Id, summary.ProductId);
        Assert.Equal(average, summary.AverageRating);
        Assert.Equal(count, summary.ReviewCount);
        Assert.Equal(buckets, new[] { summary.OneStarCount, summary.TwoStarCount, summary.ThreeStarCount,
            summary.FourStarCount, summary.FiveStarCount });
        Assert.Equal(count, buckets.Sum());
        Assert.Equal(count, (await reviews.GetPublicPageAsync(product.Id)).TotalCount);
        var list = await products.QueryProducts().SingleAsync(x => x.Id == product.Id);
        var detail = await products.GetByIdAsync(product.Id);
        Assert.NotNull(detail);
        Assert.Equal(average, list.AverageRating);
        Assert.Equal(count, list.ReviewCount);
        Assert.Equal(list.AverageRating, detail.AverageRating);
        Assert.Equal(list.ReviewCount, detail.ReviewCount);
        Assert.Empty(scope.ServiceProvider.GetRequiredService<FlowerShopDbContext>().ChangeTracker.Entries());
    }

    private static async Task<CustomerReviewDto> CreateAsync(State s, Product product, int rating, User? owner = null)
    {
        owner ??= s.Alice;
        var item = new OrderItem { ProductId = product.Id, ProductName = "Purchased Rose", Quantity = 2, UnitPrice = 250000m };
        var order = new Order { UserId = owner.Id, OrderCode = $"RA-{Guid.NewGuid():N}", Status = OrderStatus.Delivered,
            RecipientName = "Rating test", RecipientPhone = "0900000000", ShippingAddressLine = "Test Street",
            ShippingWard = "Ward", ShippingDistrict = "District", ShippingProvince = "Da Nang", ShippingCountryCode = "VN",
            Subtotal = 500000m, TotalAmount = 500000m, Items = [item], Payments = [new Payment
            { Method = PaymentMethod.CashOnDelivery, Status = PaymentStatus.Paid, Amount = 500000m, Currency = "VND", PaidAt = DateTime.UtcNow }] };
        s.Db.Orders.Add(order); await s.Db.SaveChangesAsync(); s.Db.ChangeTracker.Clear();
        using var scope = s.Factory.Services.CreateScope();
        return await scope.ServiceProvider.GetRequiredService<IReviewService>().CreateAsync(owner.Id,
            new CreateReviewDto { OrderItemId = item.Id, Rating = rating, Comment = "Rating test" });
    }

    private static async Task ModerateAsync(State s, Guid reviewId, ReviewStatus status)
    {
        using var scope = s.Factory.Services.CreateScope();
        await scope.ServiceProvider.GetRequiredService<IAdminReviewService>().UpdateStatusAsync(s.Admin.Id,
            reviewId, new UpdateReviewStatusDto { Status = status,
                ModerationReason = status == ReviewStatus.Hidden ? "Test moderation" : null });
    }

    private static async Task WithDatabaseAsync(Func<State, Task> action)
    {
        var connection = Environment.GetEnvironmentVariable("FLOWERSHOP_TEST_CONNECTION_STRING")
            ?? throw new InvalidOperationException("Missing FLOWERSHOP_TEST_CONNECTION_STRING.");
        using var factory = new TestApiFactory(connection);
        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<FlowerShopDbContext>();
        Assert.Contains("20261130052813_AddReviewModerationSupport", await db.Database.GetAppliedMigrationsAsync());
        User NewUser(UserRole role) => new() { FullName = "Rating test", Email = $"ra-{Guid.NewGuid():N}@example.invalid",
            PasswordHash = "not-used-for-login", IsActive = true, Role = role };
        var alice = NewUser(UserRole.Customer); var bob = NewUser(UserRole.Customer); var admin = NewUser(UserRole.Admin);
        var category = new Category { Name = "Rating test", Slug = $"ra-cat-{Guid.NewGuid():N}" };
        Product NewProduct() => new() { CategoryId = category.Id, Name = "Rose", Slug = $"ra-product-{Guid.NewGuid():N}",
            Price = 250000m, StockQuantity = 8, IsActive = true };
        var product = NewProduct(); var other = NewProduct(); var empty = NewProduct();
        Guid[] userIds = [alice.Id, bob.Id, admin.Id];
        try
        {
            db.AddRange(alice, bob, admin, category, product, other, empty);
            await db.SaveChangesAsync(); db.ChangeTracker.Clear();
            await action(new State(factory, db, alice, bob, admin, product, other, empty));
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

    private sealed record State(TestApiFactory Factory, FlowerShopDbContext Db, User Alice, User Bob, User Admin,
        Product Product, Product Other, Product Empty);
}
