using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using FlowerShop.Application.DTOs.Auth;
using FlowerShop.Application.DTOs.Reviews;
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

public sealed class ReviewHttpTests
{
    private const string CustomerRoute = "/api/reviews";
    private const string AdminRoute = "/api/admin/reviews";
    private const string Password = "TestPassword#2026";

    [Fact]
    public async Task Lifecycle_ShouldKeepPublicHistoryEligibilityAndRatingConsistent()
    {
        await WithDatabaseAsync(async s =>
        {
            var route = PublicRoute(s.Product.Id);
            var eligible = await GetAsync<ReviewPageDto<EligibleReviewItemDto>>(s.Alice, CustomerRoute + "/eligible-items");
            Assert.Equal(s.AliceItem.Id, Assert.Single(eligible.Items).OrderItemId);
            await AssertPublicAsync(s, null, 0);

            // Unknown properties must never bind to server-owned fields.
            using var create = await s.Alice.PostAsJsonAsync(CustomerRoute, new
            {
                orderItemId = s.AliceItem.Id, rating = 5, comment = "  Fresh roses  ",
                userId = s.BobId, productId = Guid.NewGuid(), status = 2,
                moderationReason = "spoof", moderatedByUserId = s.AdminId
            });
            var review = await ReadAsync<CustomerReviewDto>(create, HttpStatusCode.Created);
            Assert.Equal(s.AliceItem.Id, review.OrderItemId);
            Assert.Equal(s.Product.Id, review.ProductId);
            Assert.Equal("Purchased roses", review.ProductName);
            Assert.Equal("Fresh roses", review.Comment);
            Assert.Equal(ReviewStatus.Published, review.Status);
            Assert.Null(review.ModerationReason);
            var stored = await s.Db.Reviews.AsNoTracking().SingleAsync(x => x.Id == review.ReviewId);
            Assert.Equal(s.AliceId, stored.UserId);
            Assert.Null(stored.ModeratedByUserId);
            Assert.Empty((await GetAsync<ReviewPageDto<EligibleReviewItemDto>>(s.Alice, CustomerRoute + "/eligible-items")).Items);
            await AssertPublicAsync(s, 5m, 1);

            using (var publicResponse = await s.Public.GetAsync(route + "?rating=5&pageSize=1"))
            {
                Assert.Equal(HttpStatusCode.OK, publicResponse.StatusCode);
                using var json = JsonDocument.Parse(await publicResponse.Content.ReadAsStringAsync());
                var item = Assert.Single(json.RootElement.GetProperty("items").EnumerateArray().ToArray());
                Assert.Equal("Customer", item.GetProperty("reviewerLabel").GetString());
                Assert.Equal(new[] { "comment", "createdAtUtc", "rating", "reviewId", "reviewerLabel", "updatedAtUtc" },
                    item.EnumerateObject().Select(x => x.Name).OrderBy(x => x, StringComparer.Ordinal).ToArray());
            }
            Assert.Empty((await GetAsync<ReviewPageDto<ReviewDto>>(s.Public, route + "?rating=1")).Items);
            Assert.Empty((await GetAsync<ReviewPageDto<CustomerReviewDto>>(s.Bob, CustomerRoute + "/me")).Items);

            using (var hidden = await PatchAsync(s.Admin, review.ReviewId, ReviewStatus.Hidden, "  Policy violation  "))
            {
                var dto = await ReadAsync<AdminReviewDto>(hidden, HttpStatusCode.OK);
                Assert.Equal(ReviewStatus.Hidden, dto.Status);
                Assert.Equal("Policy violation", dto.ModerationReason);
                Assert.Equal(s.AdminId, dto.ModeratedByUserId);
                Assert.NotNull(dto.ModeratedAtUtc);
            }
            await AssertPublicAsync(s, null, 0);
            var adminPage = await GetAsync<ReviewPageDto<AdminReviewDto>>(s.Admin,
                $"{AdminRoute}?productId={s.Product.Id}&userId={s.AliceId}&status=1&rating=5&pageSize=1");
            Assert.Equal(review.ReviewId, Assert.Single(adminPage.Items).ReviewId);
            Assert.Equal(1, adminPage.TotalCount);

            using (var edit = await s.Alice.PutAsJsonAsync($"{CustomerRoute}/{review.ReviewId}",
                new { rating = 3, comment = "  Updated  ", status = 0, moderationReason = "spoof" }))
            {
                var dto = await ReadAsync<CustomerReviewDto>(edit, HttpStatusCode.OK);
                Assert.Equal(ReviewStatus.Hidden, dto.Status);
                Assert.Equal("Policy violation", dto.ModerationReason);
                Assert.Equal(3, dto.Rating);
            }
            await AssertPublicAsync(s, null, 0);
            using (var restore = await PatchAsync(s.Admin, review.ReviewId, ReviewStatus.Published))
            {
                var dto = await ReadAsync<AdminReviewDto>(restore, HttpStatusCode.OK);
                Assert.Equal(ReviewStatus.Published, dto.Status);
                Assert.Null(dto.ModerationReason);
                Assert.Equal(s.AdminId, dto.ModeratedByUserId);
                Assert.Equal(3, dto.Rating);
            }
            await AssertPublicAsync(s, 3m, 1);
            using (var deleted = await s.Alice.DeleteAsync($"{CustomerRoute}/{review.ReviewId}"))
            {
                Assert.Equal(HttpStatusCode.NoContent, deleted.StatusCode);
                Assert.Empty(await deleted.Content.ReadAsStringAsync());
            }
            await AssertPublicAsync(s, null, 0);
            var history = await GetAsync<ReviewPageDto<CustomerReviewDto>>(s.Alice, CustomerRoute + "/me?status=2");
            Assert.Equal(review.ReviewId, Assert.Single(history.Items).ReviewId);
            Assert.Equal(ReviewStatus.Deleted, history.Items[0].Status);
            Assert.Empty((await GetAsync<ReviewPageDto<EligibleReviewItemDto>>(s.Alice, CustomerRoute + "/eligible-items")).Items);
            await ErrorAsync(await s.Alice.PostAsJsonAsync(CustomerRoute, Request(s.AliceItem.Id)), HttpStatusCode.Conflict, "REVIEW_ALREADY_EXISTS");
            await ErrorAsync(await PatchAsync(s.Admin, review.ReviewId, ReviewStatus.Published), HttpStatusCode.Conflict, "INVALID_REVIEW_STATUS_TRANSITION");
            Assert.Equal(ReviewStatus.Deleted, await s.Db.Reviews.Where(x => x.Id == review.ReviewId).Select(x => x.Status).SingleAsync());
            await AssertPurchaseUnchangedAsync(s);
        });
    }

    [Fact]
    public async Task Authorization_ShouldRejectAnonymousWrongRoleForeignOwnershipAndInactiveAccounts()
    {
        await WithDatabaseAsync(async s =>
        {
            var absent = Guid.NewGuid();
            foreach (var (method, route, body) in new (HttpMethod, string, object?)[]
            {
                (HttpMethod.Get, CustomerRoute + "/me", null),
                (HttpMethod.Get, CustomerRoute + "/eligible-items", null),
                (HttpMethod.Post, CustomerRoute, Request(s.AliceItem.Id)),
                (HttpMethod.Put, $"{CustomerRoute}/{absent}", new UpdateReviewDto { Rating = 4 }),
                (HttpMethod.Delete, $"{CustomerRoute}/{absent}", null)
            })
            {
                await StatusAsync(await SendAsync(s.Public, method, route, body), HttpStatusCode.Unauthorized);
                await StatusAsync(await SendAsync(s.Admin, method, route, body), HttpStatusCode.Forbidden);
            }
            foreach (var (method, route, body) in new (HttpMethod, string, object?)[]
            {
                (HttpMethod.Get, AdminRoute, null),
                (HttpMethod.Patch, $"{AdminRoute}/{absent}/status", new UpdateReviewStatusDto { Status = ReviewStatus.Hidden, ModerationReason = "Reason" })
            })
            {
                await StatusAsync(await SendAsync(s.Public, method, route, body), HttpStatusCode.Unauthorized);
                await StatusAsync(await SendAsync(s.Alice, method, route, body), HttpStatusCode.Forbidden);
            }
            await ErrorAsync(await s.Bob.PostAsJsonAsync(CustomerRoute, Request(s.AliceItem.Id)), HttpStatusCode.NotFound, "ORDER_ITEM_NOT_FOUND");
            var created = await CreateAsync(s);
            await ErrorAsync(await s.Bob.PutAsJsonAsync($"{CustomerRoute}/{created.ReviewId}", new UpdateReviewDto { Rating = 1 }), HttpStatusCode.NotFound, "REVIEW_NOT_FOUND");
            await ErrorAsync(await s.Bob.DeleteAsync($"{CustomerRoute}/{created.ReviewId}"), HttpStatusCode.NotFound, "REVIEW_NOT_FOUND");
            await ErrorAsync(await s.Alice.DeleteAsync($"{CustomerRoute}/{absent}"), HttpStatusCode.NotFound, "REVIEW_NOT_FOUND");
            await ErrorAsync(await PatchAsync(s.Admin, absent, ReviewStatus.Hidden, "Reason"), HttpStatusCode.NotFound, "REVIEW_NOT_FOUND");
            await s.Db.Users.Where(x => x.Id == s.AliceId || x.Id == s.AdminId).ExecuteUpdateAsync(p => p.SetProperty(x => x.IsActive, false));
            await StatusAsync(await s.Alice.GetAsync(CustomerRoute + "/me"), HttpStatusCode.Unauthorized);
            await StatusAsync(await s.Alice.DeleteAsync($"{CustomerRoute}/{created.ReviewId}"), HttpStatusCode.Unauthorized);
            await StatusAsync(await s.Admin.GetAsync(AdminRoute), HttpStatusCode.Unauthorized);
            await StatusAsync(await PatchAsync(s.Admin, created.ReviewId, ReviewStatus.Hidden, "Reason"), HttpStatusCode.Unauthorized);
            await AssertPublicAsync(s, 5m, 1);
        });
    }

    [Fact]
    public async Task ValidationAndPurchaseFailures_ShouldNotMutateDatabase()
    {
        await WithDatabaseAsync(async s =>
        {
            await ValidationAsync(await s.Alice.PostAsJsonAsync(CustomerRoute, new { orderItemId = Guid.Empty }), "ORDER_ITEM_ID_REQUIRED", "RATING_REQUIRED");
            await ValidationAsync(await s.Alice.PostAsJsonAsync(CustomerRoute, new { orderItemId = s.AliceItem.Id, rating = 6, comment = new string('x', 2001) }), "RATING_OUT_OF_RANGE", "COMMENT_TOO_LONG");
            await ErrorAsync(await s.Alice.PostAsJsonAsync(CustomerRoute, Request(s.PendingItem.Id)), HttpStatusCode.Conflict, "ORDER_NOT_DELIVERED");
            await ErrorAsync(await s.Alice.PostAsJsonAsync(CustomerRoute, Request(Guid.NewGuid())), HttpStatusCode.NotFound, "ORDER_ITEM_NOT_FOUND");
            await s.Db.Payments.Where(x => x.OrderId == s.AliceItem.OrderId).ExecuteUpdateAsync(p => p.SetProperty(x => x.PaidAt, (DateTime?)null));
            await ErrorAsync(await s.Alice.PostAsJsonAsync(CustomerRoute, Request(s.AliceItem.Id)), HttpStatusCode.Conflict, "ORDER_PAYMENT_STATE_INVALID");
            Assert.False(await s.Db.Reviews.AnyAsync(x => x.UserId == s.AliceId));
            await s.Db.Payments.Where(x => x.OrderId == s.AliceItem.OrderId).ExecuteUpdateAsync(p => p.SetProperty(x => x.PaidAt, DateTime.UtcNow));
            var review = await CreateAsync(s);
            await ValidationAsync(await s.Alice.PutAsJsonAsync($"{CustomerRoute}/{review.ReviewId}", new { comment = "No rating" }), "RATING_REQUIRED");
            await ValidationAsync(await SendAsync(s.Admin, HttpMethod.Patch, $"{AdminRoute}/{review.ReviewId}/status", new UpdateReviewStatusDto()), "REVIEW_STATUS_REQUIRED");
            await ValidationAsync(await PatchAsync(s.Admin, review.ReviewId, ReviewStatus.Hidden, " \t "), "MODERATION_REASON_REQUIRED");
            await ValidationAsync(await PatchAsync(s.Admin, review.ReviewId, ReviewStatus.Deleted), "REVIEW_STATUS_INVALID");
            await ValidationAsync(await PatchAsync(s.Admin, review.ReviewId, ReviewStatus.Published, "Not allowed"), "MODERATION_REASON_NOT_ALLOWED");
            await ErrorAsync(await s.Public.GetAsync(PublicRoute(s.Product.Id) + "?rating=0"), HttpStatusCode.BadRequest, "RATING_OUT_OF_RANGE");
            await ErrorAsync(await s.Alice.GetAsync(CustomerRoute + "/eligible-items?pageSize=51"), HttpStatusCode.BadRequest, "PAGE_SIZE_OUT_OF_RANGE");
            await ErrorAsync(await s.Admin.GetAsync(AdminRoute + "?page=0"), HttpStatusCode.BadRequest, "PAGE_MUST_BE_POSITIVE");
            await ErrorAsync(await s.Public.GetAsync(PublicRoute(Guid.NewGuid()) + "/summary"), HttpStatusCode.NotFound, "PRODUCT_NOT_FOUND");
            await AssertPublicAsync(s, 5m, 1);
            await s.Db.Products.Where(x => x.Id == s.Product.Id).ExecuteUpdateAsync(p => p.SetProperty(x => x.IsActive, false));
            await ErrorAsync(await s.Public.GetAsync(PublicRoute(s.Product.Id)), HttpStatusCode.NotFound, "PRODUCT_NOT_FOUND");
            await ErrorAsync(await s.Public.GetAsync(PublicRoute(s.Product.Id) + "/summary"), HttpStatusCode.NotFound, "PRODUCT_NOT_FOUND");
            var history = await GetAsync<ReviewPageDto<CustomerReviewDto>>(s.Alice, CustomerRoute + "/me");
            Assert.False(Assert.Single(history.Items).IsProductActive);
        });
    }

    [Fact]
    public async Task PublicAndAdminPages_ShouldFilterBeforePagingAndKeepCustomerHistoryIsolated()
    {
        await WithDatabaseAsync(async s =>
        {
            var alice = await CreateAsync(s);
            var eligible = await GetAsync<ReviewPageDto<EligibleReviewItemDto>>(s.Bob, CustomerRoute + "/eligible-items");
            var bobItem = Assert.Single(eligible.Items);
            using var response = await s.Bob.PostAsJsonAsync(CustomerRoute,
                new CreateReviewDto { OrderItemId = bobItem.OrderItemId, Rating = 2 });
            var bob = await ReadAsync<CustomerReviewDto>(response, HttpStatusCode.Created);
            var route = PublicRoute(s.Product.Id);
            var first = await GetAsync<ReviewPageDto<ReviewDto>>(s.Public, route + "?page=1&pageSize=1");
            var second = await GetAsync<ReviewPageDto<ReviewDto>>(s.Public, route + "?page=2&pageSize=1");
            Assert.Equal(2, first.TotalCount);
            Assert.Equal(2, first.TotalPages);
            Assert.Equal(2, second.TotalCount);
            var ids = new[] { Assert.Single(first.Items).ReviewId, Assert.Single(second.Items).ReviewId };
            Assert.NotEqual(ids[0], ids[1]);
            Assert.Contains(alice.ReviewId, ids);
            Assert.Contains(bob.ReviewId, ids);
            var onlyTwo = await GetAsync<ReviewPageDto<ReviewDto>>(s.Public, route + "?rating=2&pageSize=1");
            Assert.Equal(1, onlyTwo.TotalCount);
            Assert.Equal(bob.ReviewId, Assert.Single(onlyTwo.Items).ReviewId);
            var summary = await GetAsync<ProductReviewSummaryDto>(s.Public, route + "/summary");
            Assert.Equal(3.5m, summary.AverageRating);
            Assert.Equal(2, summary.ReviewCount);
            Assert.Equal(1, summary.TwoStarCount);
            Assert.Equal(1, summary.FiveStarCount);
            var adminPage = await GetAsync<ReviewPageDto<AdminReviewDto>>(s.Admin,
                $"{AdminRoute}?productId={s.Product.Id}&userId={s.BobId}&rating=2&status=0&pageSize=1");
            Assert.Equal(1, adminPage.TotalCount);
            Assert.Equal(bob.ReviewId, Assert.Single(adminPage.Items).ReviewId);
            var mine = await GetAsync<ReviewPageDto<CustomerReviewDto>>(s.Alice, CustomerRoute + "/me");
            Assert.Equal(alice.ReviewId, Assert.Single(mine.Items).ReviewId);
            var outOfRange = await GetAsync<ReviewPageDto<ReviewDto>>(s.Public, route + "?page=3&pageSize=1");
            Assert.Empty(outOfRange.Items);
            Assert.Equal(2, outOfRange.TotalCount);
        });
    }

    [Fact]
    public async Task ConcurrentCreate_ShouldCommitExactlyOneReview()
    {
        await WithDatabaseAsync(async s =>
        {
            using var second = Client(s.Factory);
            second.DefaultRequestHeaders.Authorization = s.Alice.DefaultRequestHeaders.Authorization;
            var responses = await Task.WhenAll(s.Alice.PostAsJsonAsync(CustomerRoute, Request(s.AliceItem.Id)),
                second.PostAsJsonAsync(CustomerRoute, Request(s.AliceItem.Id)));
            try
            {
                var winner = Assert.Single(responses, x => x.StatusCode == HttpStatusCode.Created);
                var loser = Assert.Single(responses, x => x.StatusCode == HttpStatusCode.Conflict);
                var created = await ReadAsync<CustomerReviewDto>(winner, HttpStatusCode.Created);
                await ErrorAsync(loser, HttpStatusCode.Conflict, "REVIEW_ALREADY_EXISTS");
                var rows = await s.Db.Reviews.AsNoTracking().Where(x => x.OrderItemId == s.AliceItem.Id).ToListAsync();
                Assert.Equal(created.ReviewId, Assert.Single(rows).Id);
                await AssertPublicAsync(s, 5m, 1);
                await AssertPurchaseUnchangedAsync(s);
            }
            finally { foreach (var response in responses) response.Dispose(); }
        });
    }

    [Fact]
    public async Task ConcurrentRestoreAndDelete_ShouldNeverResurrectDeletedReview()
    {
        await WithDatabaseAsync(async s =>
        {
            var review = await CreateAsync(s);
            await StatusAsync(await PatchAsync(s.Admin, review.ReviewId, ReviewStatus.Hidden, "Reason"), HttpStatusCode.OK);
            var restore = PatchAsync(s.Admin, review.ReviewId, ReviewStatus.Published);
            var delete = s.Alice.DeleteAsync($"{CustomerRoute}/{review.ReviewId}");
            await Task.WhenAll(restore, delete);
            using var restored = await restore;
            using var deleted = await delete;
            Assert.Equal(HttpStatusCode.NoContent, deleted.StatusCode);
            if (restored.StatusCode != HttpStatusCode.OK)
                await ErrorAsync(restored, HttpStatusCode.Conflict, "INVALID_REVIEW_STATUS_TRANSITION");
            var row = await s.Db.Reviews.AsNoTracking().SingleAsync(x => x.Id == review.ReviewId);
            Assert.Equal(ReviewStatus.Deleted, row.Status);
            Assert.Equal(5, row.Rating);
            Assert.Equal(s.AdminId, row.ModeratedByUserId);
            await AssertPublicAsync(s, null, 0);
            await AssertPurchaseUnchangedAsync(s);
        });
    }

    private static string PublicRoute(Guid productId) => $"/api/products/{productId}/reviews";
    private static CreateReviewDto Request(Guid itemId) => new() { OrderItemId = itemId, Rating = 5, Comment = "Review text" };
    private static async Task<CustomerReviewDto> CreateAsync(State s)
    {
        using var response = await s.Alice.PostAsJsonAsync(CustomerRoute, Request(s.AliceItem.Id));
        return await ReadAsync<CustomerReviewDto>(response, HttpStatusCode.Created);
    }

    private static Task<HttpResponseMessage> PatchAsync(HttpClient client, Guid id, ReviewStatus status, string? reason = null)
        => SendAsync(client, HttpMethod.Patch, $"{AdminRoute}/{id}/status", new UpdateReviewStatusDto { Status = status, ModerationReason = reason });

    private static async Task<HttpResponseMessage> SendAsync(HttpClient client, HttpMethod method, string route, object? body)
    {
        using var request = new HttpRequestMessage(method, route);
        if (body is not null) request.Content = JsonContent.Create(body);
        return await client.SendAsync(request);
    }

    private static async Task<T> ReadAsync<T>(HttpResponseMessage response, HttpStatusCode expected)
    {
        Assert.Equal(expected, response.StatusCode);
        return Assert.IsType<T>(await response.Content.ReadFromJsonAsync<T>());
    }

    private static async Task<T> GetAsync<T>(HttpClient client, string route)
    {
        using var response = await client.GetAsync(route);
        return await ReadAsync<T>(response, HttpStatusCode.OK);
    }

    private static Task StatusAsync(HttpResponseMessage response, HttpStatusCode expected)
    {
        using (response) Assert.Equal(expected, response.StatusCode);
        return Task.CompletedTask;
    }

    private static async Task ErrorAsync(HttpResponseMessage response, HttpStatusCode expected, string detail)
    {
        using (response)
        {
            var problem = await ReadAsync<ProblemDetails>(response, expected);
            Assert.Equal((int)expected, problem.Status);
            Assert.Equal(detail, problem.Detail);
        }
    }

    private static async Task ValidationAsync(HttpResponseMessage response, params string[] expected)
    {
        using (response)
        {
            var problem = await ReadAsync<ValidationProblemDetails>(response, HttpStatusCode.BadRequest);
            var errors = problem.Errors.Values.SelectMany(x => x).ToArray();
            foreach (var code in expected) Assert.Contains(code, errors);
        }
    }

    private static async Task AssertPublicAsync(State s, decimal? rating, int count)
    {
        var route = PublicRoute(s.Product.Id);
        var summary = await GetAsync<ProductReviewSummaryDto>(s.Public, route + "/summary");
        Assert.Equal(s.Product.Id, summary.ProductId);
        Assert.Equal(rating, summary.AverageRating);
        Assert.Equal(count, summary.ReviewCount);
        Assert.Equal(count, summary.OneStarCount + summary.TwoStarCount + summary.ThreeStarCount + summary.FourStarCount + summary.FiveStarCount);
        var page = await GetAsync<ReviewPageDto<ReviewDto>>(s.Public, route);
        Assert.Equal(count, page.TotalCount);
        Assert.Equal(count, page.Items.Count);
        if (count == 1) Assert.Equal(rating, (decimal?)page.Items[0].Rating);
    }

    private static async Task AssertPurchaseUnchangedAsync(State s)
    {
        var order = await s.Db.Orders.AsNoTracking().SingleAsync(x => x.Id == s.AliceItem.OrderId);
        var payment = await s.Db.Payments.AsNoTracking().SingleAsync(x => x.OrderId == order.Id);
        Assert.Equal(OrderStatus.Delivered, order.Status);
        Assert.Equal(500000m, order.TotalAmount);
        Assert.Null(order.UpdatedAt);
        Assert.Equal(PaymentStatus.Paid, payment.Status);
        Assert.Equal(500000m, payment.Amount);
        Assert.NotNull(payment.PaidAt);
        Assert.Equal(8, await s.Db.Products.Where(x => x.Id == s.Product.Id).Select(x => x.StockQuantity).SingleAsync());
    }

    private static HttpClient Client(TestApiFactory factory) => factory.CreateClient(new WebApplicationFactoryClientOptions
    { BaseAddress = new Uri("https://localhost"), AllowAutoRedirect = false });

    private static async Task LoginAsync(HttpClient client, User user)
    {
        using var response = await client.PostAsJsonAsync("/api/auth/login", new LoginDto { Email = user.Email, Password = Password });
        var token = await ReadAsync<LoginResponseDto>(response, HttpStatusCode.OK);
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token.AccessToken);
    }

    private static (Order Order, OrderItem Item) Purchase(User owner, Product product, OrderStatus status)
    {
        var item = new OrderItem { ProductId = product.Id, ProductName = "Purchased roses", Quantity = 2, UnitPrice = 250000m };
        var order = new Order { UserId = owner.Id, OrderCode = $"RH-{Guid.NewGuid():N}", Status = status,
            RecipientName = "Review test", RecipientPhone = "0900000000", ShippingAddressLine = "Test street",
            ShippingWard = "Ward", ShippingDistrict = "District", ShippingProvince = "Da Nang", ShippingCountryCode = "VN",
            Subtotal = 500000m, TotalAmount = 500000m, Items = [item], Payments = [new Payment
            { Method = PaymentMethod.CashOnDelivery, Status = status == OrderStatus.Delivered ? PaymentStatus.Paid : PaymentStatus.Pending,
                Amount = 500000m, Currency = "VND", PaidAt = status == OrderStatus.Delivered ? DateTime.UtcNow : null }] };
        return (order, item);
    }

    private static async Task WithDatabaseAsync(Func<State, Task> action)
    {
        var connection = Environment.GetEnvironmentVariable("FLOWERSHOP_TEST_CONNECTION_STRING")
            ?? throw new InvalidOperationException("Missing FLOWERSHOP_TEST_CONNECTION_STRING.");
        using var factory = new TestApiFactory(connection);
        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<FlowerShopDbContext>();
        var hasher = scope.ServiceProvider.GetRequiredService<IPasswordHasher<User>>();
        Assert.Contains("20261130052813_AddReviewModerationSupport", await db.Database.GetAppliedMigrationsAsync());
        User NewUser(UserRole role)
        {
            var user = new User { FullName = "Private review test", Email = $"rh-{Guid.NewGuid():N}@example.invalid",
                Role = role, IsActive = true };
            user.PasswordHash = hasher.HashPassword(user, Password);
            return user;
        }
        var alice = NewUser(UserRole.Customer); var bob = NewUser(UserRole.Customer); var admin = NewUser(UserRole.Admin);
        var category = new Category { Name = "Review HTTP test", Slug = $"rh-cat-{Guid.NewGuid():N}" };
        var product = new Product { CategoryId = category.Id, Name = "Current roses", Slug = $"rh-product-{Guid.NewGuid():N}",
            Price = 250000m, StockQuantity = 8, IsActive = true };
        var a = Purchase(alice, product, OrderStatus.Delivered);
        var b = Purchase(bob, product, OrderStatus.Delivered);
        var pending = Purchase(alice, product, OrderStatus.Pending);
        Guid[] orderIds = [a.Order.Id, b.Order.Id, pending.Order.Id];
        Guid[] userIds = [alice.Id, bob.Id, admin.Id];
        try
        {
            db.AddRange(alice, bob, admin, category, product, a.Order, b.Order, pending.Order);
            await db.SaveChangesAsync(); db.ChangeTracker.Clear();
            using var publicClient = Client(factory); using var aliceClient = Client(factory);
            using var bobClient = Client(factory); using var adminClient = Client(factory);
            await LoginAsync(aliceClient, alice); await LoginAsync(bobClient, bob); await LoginAsync(adminClient, admin);
            await action(new State(factory, db, publicClient, aliceClient, bobClient, adminClient,
                alice.Id, bob.Id, admin.Id, product, a.Item, pending.Item));
        }
        finally
        {
            db.ChangeTracker.Clear();
            await db.Reviews.Where(x => userIds.Contains(x.UserId)).ExecuteDeleteAsync();
            await db.Payments.Where(x => orderIds.Contains(x.OrderId)).ExecuteDeleteAsync();
            await db.OrderItems.Where(x => orderIds.Contains(x.OrderId)).ExecuteDeleteAsync();
            await db.Orders.Where(x => orderIds.Contains(x.Id)).ExecuteDeleteAsync();
            await db.Products.Where(x => x.Id == product.Id).ExecuteDeleteAsync();
            await db.Categories.Where(x => x.Id == category.Id).ExecuteDeleteAsync();
            await db.Users.Where(x => userIds.Contains(x.Id)).ExecuteDeleteAsync();
        }
    }

    private sealed record State(TestApiFactory Factory, FlowerShopDbContext Db, HttpClient Public, HttpClient Alice,
        HttpClient Bob, HttpClient Admin, Guid AliceId, Guid BobId, Guid AdminId, Product Product,
        OrderItem AliceItem, OrderItem PendingItem);
}
