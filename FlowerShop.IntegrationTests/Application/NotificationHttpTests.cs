using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using FlowerShop.Application.DTOs.Auth;
using FlowerShop.Application.DTOs.Notifications;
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

public sealed class NotificationHttpTests
{
    private const string Route = "/api/notifications";
    private const string Password = "TestPassword#2026";
    private static readonly DateTime Created = new(2025, 1, 1, 0, 0, 0, DateTimeKind.Utc);

    [Fact]
    public async Task ListAndCount_ShouldRespectOwnerFiltersPagingAndResponseContract()
    {
        await WithFixtureAsync(async f =>
        {
            using var response = await f.Alice.GetAsync(Route);
            var page = await ReadAsync<NotificationPageDto>(response);
            AssertNoStore(response);
            Assert.Equal(1, page.Page);
            Assert.Equal(10, page.PageSize);
            Assert.Equal(3, page.TotalCount);
            Assert.Equal(1, page.TotalPages);
            Assert.Equal(new[] { f.Latest.Id, f.OldRead.Id, f.OldUnread.Id },
                page.Items.Select(x => x.NotificationId).ToArray());
            Assert.All(page.Items, x => Assert.Equal(DateTimeKind.Utc, x.CreatedAtUtc.Kind));
            Assert.Null(page.Items[0].TargetUrl); // Unsafe legacy URL is suppressed.
            using var json = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
            var item = json.RootElement.GetProperty("items")[0];
            string[] expected = ["notificationId", "type", "title", "content", "targetUrl", "orderId", "eventKind", "isRead", "readAtUtc", "createdAtUtc"];
            Assert.Equal(expected.OrderBy(x => x, StringComparer.Ordinal),
                item.EnumerateObject().Select(x => x.Name).OrderBy(x => x, StringComparer.Ordinal));
            Assert.Equal(4, item.GetProperty("type").GetInt32());

            var filtered = await GetAsync<NotificationPageDto>(f.Alice,
                Route + "?isRead=false&type=1&page=1&pageSize=1");
            Assert.Equal(1, filtered.TotalCount);
            Assert.Equal(f.OldUnread.Id, Assert.Single(filtered.Items).NotificationId);
            var read = await GetAsync<NotificationPageDto>(f.Alice, Route + "?isRead=true");
            Assert.Equal(f.OldRead.Id, Assert.Single(read.Items).NotificationId);
            var second = await GetAsync<NotificationPageDto>(f.Alice, Route + "?page=2&pageSize=2");
            Assert.Equal(3, second.TotalCount);
            Assert.Equal(2, second.TotalPages);
            Assert.Equal(f.OldUnread.Id, Assert.Single(second.Items).NotificationId);
            var beyond = await GetAsync<NotificationPageDto>(f.Alice, Route + "?page=3&pageSize=2");
            Assert.Empty(beyond.Items);
            Assert.Equal(3, beyond.TotalCount);
            var empty = await GetAsync<NotificationPageDto>(f.Alice, Route + "?type=2");
            Assert.Empty(empty.Items);
            Assert.Equal(0, empty.TotalPages);
            var spoofed = await GetAsync<NotificationPageDto>(f.Alice, Route + $"?userId={f.BobId}");
            Assert.Equal(3, spoofed.TotalCount);
            Assert.DoesNotContain(spoofed.Items, x => x.NotificationId == f.Foreign.Id);
            Assert.Equal(f.Foreign.Id, Assert.Single((await GetAsync<NotificationPageDto>(f.Bob, Route)).Items).NotificationId);
            using var countResponse = await f.Alice.GetAsync(Route + "/unread-count");
            Assert.Equal(2, (await ReadAsync<UnreadNotificationCountDto>(countResponse)).UnreadCount);
            AssertNoStore(countResponse);
            Assert.Equal(1, (await GetAsync<UnreadNotificationCountDto>(f.Bob, Route + "/unread-count")).UnreadCount);
        });
    }

    [Fact]
    public async Task ReadCommands_ShouldBeIdempotentAndNeverModifyForeignRows()
    {
        await WithFixtureAsync(async f =>
        {
            var url = $"{Route}/{f.Latest.Id}/read";
            // No input body is required; unknown query parameters cannot select another actor.
            using var firstResponse = await f.Alice.PatchAsync(url + $"?userId={f.BobId}", null);
            var first = await ReadAsync<NotificationDto>(firstResponse);
            AssertNoStore(firstResponse);
            Assert.True(first.IsRead);
            Assert.NotNull(first.ReadAtUtc);
            Assert.Equal(DateTimeKind.Utc, first.ReadAtUtc.Value.Kind);
            Assert.Equal(f.Latest.Id, first.NotificationId);
            var before = await f.Db.Notifications.AsNoTracking().SingleAsync(x => x.Id == f.Latest.Id);
            using var replayResponse = await f.Alice.PatchAsync(url, null);
            var replay = await ReadAsync<NotificationDto>(replayResponse);
            Assert.Equal(first.ReadAtUtc, replay.ReadAtUtc);
            Assert.Equal(1, (await GetAsync<UnreadNotificationCountDto>(f.Alice, Route + "/unread-count")).UnreadCount);
            using var allResponse = await f.Alice.PatchAsync(Route + "/read-all", null);
            Assert.Equal(1, (await ReadAsync<MarkAllNotificationsReadResultDto>(allResponse)).MarkedCount);
            AssertNoStore(allResponse);
            using var allReplay = await f.Alice.PatchAsync(Route + "/read-all", null);
            Assert.Equal(0, (await ReadAsync<MarkAllNotificationsReadResultDto>(allReplay)).MarkedCount);
            Assert.Equal(0, (await GetAsync<UnreadNotificationCountDto>(f.Alice, Route + "/unread-count")).UnreadCount);
            var after = await f.Db.Notifications.AsNoTracking().SingleAsync(x => x.Id == f.Latest.Id);
            Assert.Equal(before.ReadAt, after.ReadAt);
            Assert.Equal(before.UpdatedAt, after.UpdatedAt);
            var old = await f.Db.Notifications.AsNoTracking().SingleAsync(x => x.Id == f.OldRead.Id);
            Assert.Equal(f.OldRead.ReadAt, old.ReadAt);
            Assert.Equal(f.OldRead.UpdatedAt, old.UpdatedAt);
            Assert.Null(await f.Db.Notifications.Where(x => x.Id == f.Foreign.Id).Select(x => x.ReadAt).SingleAsync());
            Assert.Equal(1, (await GetAsync<UnreadNotificationCountDto>(f.Bob, Route + "/unread-count")).UnreadCount);
            Assert.Empty(f.Db.ChangeTracker.Entries());
        });
    }

    [Fact]
    public async Task AuthorizationAndValidation_ShouldRejectInvalidRequestsWithoutMutation()
    {
        await WithFixtureAsync(async f =>
        {
            (HttpMethod Method, string Url)[] endpoints =
            [
                (HttpMethod.Get, Route), (HttpMethod.Get, Route + "/unread-count"),
                (HttpMethod.Patch, $"{Route}/{f.Latest.Id}/read"), (HttpMethod.Patch, Route + "/read-all")
            ];
            foreach (var endpoint in endpoints)
            {
                await ExpectStatusAsync(f.Public, endpoint.Method, endpoint.Url, HttpStatusCode.Unauthorized);
                await ExpectStatusAsync(f.Admin, endpoint.Method, endpoint.Url, HttpStatusCode.Forbidden);
            }
            foreach (var id in new[] { f.Latest.Id, Guid.NewGuid() })
            {
                using var response = await f.Bob.PatchAsync($"{Route}/{id}/read", null);
                Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
                var problem = Assert.IsType<ProblemDetails>(await response.Content.ReadFromJsonAsync<ProblemDetails>());
                Assert.Equal("NOTIFICATION_NOT_FOUND", problem.Detail);
            }
            foreach (var query in new[] { "page=0", "pageSize=0", "pageSize=51", "type=0", "type=999", "type=invalid", "isRead=invalid", "page=2147483647&pageSize=50" })
                await ExpectStatusAsync(f.Alice, HttpMethod.Get, Route + "?" + query, HttpStatusCode.BadRequest);
            await ExpectStatusAsync(f.Alice, HttpMethod.Patch, $"{Route}/{Guid.Empty}/read", HttpStatusCode.BadRequest);
            await ExpectStatusAsync(f.Alice, HttpMethod.Patch, Route + "/not-a-guid/read", HttpStatusCode.NotFound);
            await ExpectStatusAsync(f.Alice, HttpMethod.Post, Route, HttpStatusCode.MethodNotAllowed);
            await ExpectStatusAsync(f.Alice, HttpMethod.Delete, Route, HttpStatusCode.MethodNotAllowed);

            // Existing token must be rejected as soon as subsequent request validation sees an inactive user.
            await f.Db.Users.Where(x => x.Id == f.AliceId).ExecuteUpdateAsync(s => s.SetProperty(x => x.IsActive, false));
            foreach (var endpoint in endpoints)
                await ExpectStatusAsync(f.Alice, endpoint.Method, endpoint.Url, HttpStatusCode.Unauthorized);
            Assert.Null(await f.Db.Notifications.Where(x => x.Id == f.Latest.Id).Select(x => x.ReadAt).SingleAsync());
            Assert.Null(await f.Db.Notifications.Where(x => x.Id == f.OldUnread.Id).Select(x => x.ReadAt).SingleAsync());
            Assert.Null(await f.Db.Notifications.Where(x => x.Id == f.Foreign.Id).Select(x => x.ReadAt).SingleAsync());
        });
    }

    private static void AssertNoStore(HttpResponseMessage response)
        => Assert.True(response.Headers.CacheControl?.NoStore == true);

    private static async Task<T> ReadAsync<T>(HttpResponseMessage response)
    {
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        return Assert.IsType<T>(await response.Content.ReadFromJsonAsync<T>());
    }

    private static async Task<T> GetAsync<T>(HttpClient client, string url)
    {
        using var response = await client.GetAsync(url);
        return await ReadAsync<T>(response);
    }

    private static async Task ExpectStatusAsync(HttpClient client, HttpMethod method, string url, HttpStatusCode status)
    {
        using var request = new HttpRequestMessage(method, url);
        using var response = await client.SendAsync(request);
        Assert.Equal(status, response.StatusCode);
    }

    private static HttpClient Client(TestApiFactory factory) => factory.CreateClient(new WebApplicationFactoryClientOptions
    { BaseAddress = new Uri("https://localhost"), AllowAutoRedirect = false });

    private static async Task LoginAsync(HttpClient client, User user)
    {
        using var response = await client.PostAsJsonAsync("/api/auth/login", new LoginDto { Email = user.Email, Password = Password });
        var token = await ReadAsync<LoginResponseDto>(response);
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token.AccessToken);
    }

    private static async Task WithFixtureAsync(Func<Fixture, Task> action)
    {
        var connection = Environment.GetEnvironmentVariable("FLOWERSHOP_TEST_CONNECTION_STRING")
            ?? throw new InvalidOperationException("Missing FLOWERSHOP_TEST_CONNECTION_STRING.");
        using var factory = new TestApiFactory(connection);
        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<FlowerShopDbContext>();
        var hasher = scope.ServiceProvider.GetRequiredService<IPasswordHasher<User>>();
        Assert.Contains(await db.Database.GetAppliedMigrationsAsync(), x => x.EndsWith("_AddNotificationOrderEventSupport", StringComparison.Ordinal));
        User NewUser(UserRole role)
        {
            var user = new User { FullName = "Notification HTTP Test", Email = $"nht-{Guid.NewGuid():N}@example.invalid", Role = role, IsActive = true };
            user.PasswordHash = hasher.HashPassword(user, Password);
            return user;
        }
        var alice = NewUser(UserRole.Customer);
        var bob = NewUser(UserRole.Customer);
        var admin = NewUser(UserRole.Admin);
        Notification NewNotification(User owner, NotificationType type, int day, bool read = false) => new()
        {
            UserId = owner.Id, Type = type, Title = "Notification HTTP test", Content = "Fixture only",
            CreatedAt = Created.AddDays(day), ReadAt = read ? Created.AddDays(day).AddHours(1) : null,
            UpdatedAt = read ? Created.AddDays(day).AddHours(1) : null
        };
        var latest = NewNotification(alice, NotificationType.System, 3);
        latest.TargetUrl = "https://example.invalid/unsafe";
        var oldRead = NewNotification(alice, NotificationType.Order, 2, read: true);
        var oldUnread = NewNotification(alice, NotificationType.Order, 1);
        var foreign = NewNotification(bob, NotificationType.Order, 4);
        Guid[] userIds = [alice.Id, bob.Id, admin.Id];
        try
        {
            db.AddRange(alice, bob, admin, latest, oldRead, oldUnread, foreign);
            await db.SaveChangesAsync();
            db.ChangeTracker.Clear();
            using var publicClient = Client(factory);
            using var aliceClient = Client(factory);
            using var bobClient = Client(factory);
            using var adminClient = Client(factory);
            await LoginAsync(aliceClient, alice);
            await LoginAsync(bobClient, bob);
            await LoginAsync(adminClient, admin);
            await action(new Fixture(db, publicClient, aliceClient, bobClient, adminClient, alice.Id, bob.Id, latest, oldRead, oldUnread, foreign));
        }
        finally
        {
            db.ChangeTracker.Clear();
            await db.Notifications.Where(x => userIds.Contains(x.UserId)).ExecuteDeleteAsync();
            await db.Users.Where(x => userIds.Contains(x.Id)).ExecuteDeleteAsync();
        }
    }

    private sealed record Fixture(FlowerShopDbContext Db, HttpClient Public, HttpClient Alice, HttpClient Bob,
        HttpClient Admin, Guid AliceId, Guid BobId, Notification Latest, Notification OldRead,
        Notification OldUnread, Notification Foreign);
}
