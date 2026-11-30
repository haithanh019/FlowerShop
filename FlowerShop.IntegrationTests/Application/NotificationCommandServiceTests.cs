using System.ComponentModel.DataAnnotations;
using FlowerShop.Application.Common.Exceptions;
using FlowerShop.Application.Interfaces.Queries;
using FlowerShop.Application.Interfaces.Services;
using FlowerShop.Application.Services;
using FlowerShop.Domain.Entities;
using FlowerShop.Domain.Enums;
using FlowerShop.Domain.Interfaces.Repositories;
using FlowerShop.Infrastructure.Data;
using FlowerShop.IntegrationTests.Helpers;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Xunit;

namespace FlowerShop.IntegrationTests.Application;

public sealed class NotificationCommandServiceTests
{
    private static readonly DateTime Now = new(2040, 1, 1, 0, 0, 0, DateTimeKind.Utc);
    private static readonly DateTime First = Now.AddSeconds(1);
    private static readonly DateTime Second = Now.AddSeconds(2);

    [Fact]
    public async Task MarkOne_ShouldBeIdempotentAndPreserveFirstTimestamp()
    {
        await WithFixtureAsync(async f =>
        {
            using var scope = f.Factory.Services.CreateScope();
            var db = scope.ServiceProvider.GetRequiredService<FlowerShopDbContext>();
            // Resolve real registrations, not just directly constructed implementations.
            Assert.IsType<NotificationCommandService>(scope.ServiceProvider.GetRequiredService<INotificationCommandService>());
            var first = Command(scope.ServiceProvider, First.AddTicks(9999));
            var result = await first.MarkAsReadAsync(f.Alice.Id, f.Single.Id);
            Assert.Equal(f.Single.Id, result.NotificationId);
            Assert.True(result.IsRead);
            Assert.Equal(First, result.ReadAtUtc);
            Assert.Equal(DateTimeKind.Utc, result.ReadAtUtc!.Value.Kind);
            Assert.Null(result.TargetUrl); // unsafe legacy URL is suppressed by shared mapper
            var second = Command(scope.ServiceProvider, Second);
            var repeat = await second.MarkAsReadAsync(f.Alice.Id, f.Single.Id);
            Assert.Equal(result, repeat);
            var row = await ReadAsync(db, f.Single.Id);
            Assert.Equal(First, row.ReadAt);
            Assert.Equal(First, row.UpdatedAt);
            // Clock rollback: a future CreatedAt must not yield an earlier ReadAt.
            var future = await first.MarkAsReadAsync(f.Alice.Id, f.Future.Id);
            Assert.Equal(f.Future.CreatedAt, future.ReadAtUtc);
            var futureRow = await ReadAsync(db, f.Future.Id);
            Assert.Equal(f.Future.CreatedAt, futureRow.UpdatedAt);
            // Pre-existing later UpdatedAt must not move backwards.
            await first.MarkAsReadAsync(f.Alice.Id, f.LaterUpdated.Id);
            var later = await ReadAsync(db, f.LaterUpdated.Id);
            Assert.Equal(First, later.ReadAt);
            Assert.Equal(f.LaterUpdated.UpdatedAt, later.UpdatedAt);
            Assert.Empty(db.ChangeTracker.Entries());
        });
    }

    [Fact]
    public async Task MarkAll_ShouldOnlyChangeVisibleUnreadRowsAndReturnAffectedCount()
    {
        await WithFixtureAsync(async f =>
        {
            using var scope = f.Factory.Services.CreateScope();
            var sp = scope.ServiceProvider;
            var db = sp.GetRequiredService<FlowerShopDbContext>();
            var query = sp.GetRequiredService<INotificationQueryService>();
            Assert.Equal(4, (await query.GetUnreadCountAsync(f.Alice.Id)).UnreadCount);
            var command = Command(sp, First);
            Assert.Equal(4, (await command.MarkAllAsReadAsync(f.Alice.Id)).MarkedCount);
            Assert.Equal(0, (await query.GetUnreadCountAsync(f.Alice.Id)).UnreadCount);
            Assert.Equal(0, (await Command(sp, Second).MarkAllAsReadAsync(f.Alice.Id)).MarkedCount);
            Assert.Equal(1, (await query.GetUnreadCountAsync(f.Bob.Id)).UnreadCount);

            foreach (var n in new[] { f.Single, f.Linked, f.Future, f.LaterUpdated })
            {
                var row = await ReadAsync(db, n.Id);
                var expected = n.CreatedAt > First ? n.CreatedAt : First;
                Assert.Equal(expected, row.ReadAt);
                Assert.Equal(n.UpdatedAt is { } old && old > expected ? old : expected, row.UpdatedAt);
            }
            var prior = await ReadAsync(db, f.AlreadyRead.Id);
            Assert.Equal(f.AlreadyRead.ReadAt, prior.ReadAt);
            Assert.Equal(f.AlreadyRead.UpdatedAt, prior.UpdatedAt);
            var foreign = await ReadAsync(db, f.Foreign.Id);
            Assert.Null(foreign.ReadAt);
            Assert.Null(foreign.UpdatedAt);
            var malformed = await ReadAsync(db, f.Malformed.Id);
            Assert.Null(malformed.ReadAt);
            Assert.Null(malformed.UpdatedAt);
            Assert.Empty(db.ChangeTracker.Entries());
        });
    }

    [Fact]
    public async Task Commands_ShouldRejectUnauthorizedAndHideMissingOrForeignRows()
    {
        await WithFixtureAsync(async f =>
        {
            using var scope = f.Factory.Services.CreateScope();
            var sp = scope.ServiceProvider;
            var command = Command(sp, First);
            foreach (var id in new[] { f.Admin.Id, f.Inactive.Id, Guid.NewGuid() })
            {
                var one = await Assert.ThrowsAsync<BusinessException>(() => command.MarkAsReadAsync(id, f.Single.Id));
                var all = await Assert.ThrowsAsync<BusinessException>(() => command.MarkAllAsReadAsync(id));
                Assert.Equal(BusinessErrorType.Unauthorized, one.ErrorType);
                Assert.Equal(BusinessErrorType.Unauthorized, all.ErrorType);
                Assert.Equal("CUSTOMER_ACCESS_REQUIRED", one.Message);
                Assert.Equal(one.Message, all.Message);
            }
            foreach (var id in new[] { f.Foreign.Id, f.Malformed.Id, Guid.NewGuid() })
            {
                var error = await Assert.ThrowsAsync<BusinessException>(() => command.MarkAsReadAsync(f.Alice.Id, id));
                Assert.Equal(BusinessErrorType.NotFound, error.ErrorType);
                Assert.Equal("NOTIFICATION_NOT_FOUND", error.Message);
            }
            // Bob owns the linked order, but not the malformed notification itself.
            var bobError = await Assert.ThrowsAsync<BusinessException>(() => command.MarkAsReadAsync(f.Bob.Id, f.Malformed.Id));
            Assert.Equal(BusinessErrorType.NotFound, bobError.ErrorType);
            Assert.Equal("USER_ID_REQUIRED", (await Assert.ThrowsAsync<ValidationException>(
                () => command.MarkAsReadAsync(Guid.Empty, f.Single.Id))).Message);
            Assert.Equal("USER_ID_REQUIRED", (await Assert.ThrowsAsync<ValidationException>(
                () => command.MarkAllAsReadAsync(Guid.Empty))).Message);
            Assert.Equal("NOTIFICATION_ID_REQUIRED", (await Assert.ThrowsAsync<ValidationException>(
                () => command.MarkAsReadAsync(f.Alice.Id, Guid.Empty))).Message);
            var db = sp.GetRequiredService<FlowerShopDbContext>();
            Assert.Null((await ReadAsync(db, f.Single.Id)).ReadAt);
            Assert.Null((await ReadAsync(db, f.Foreign.Id)).ReadAt);
            Assert.Null((await ReadAsync(db, f.Malformed.Id)).ReadAt);
            Assert.Empty(db.ChangeTracker.Entries());
        });
    }

    [Fact]
    public async Task ConcurrentMarkOne_ShouldReturnSameWinningTimestamp()
    {
        await WithFixtureAsync(async f =>
        {
            var start = new TaskCompletionSource<bool>(TaskCreationOptions.RunContinuationsAsynchronously);
            async Task<DateTime?> Run(DateTime time)
            {
                using var scope = f.Factory.Services.CreateScope();
                await start.Task;
                var result = await Command(scope.ServiceProvider, time).MarkAsReadAsync(f.Alice.Id, f.Single.Id);
                Assert.True(result.IsRead);
                return result.ReadAtUtc;
            }
            var a = Run(First);
            var b = Run(Second);
            start.SetResult(true);
            var timestamps = await Task.WhenAll(a, b);
            Assert.NotNull(timestamps[0]);
            Assert.Contains(timestamps[0]!.Value, new[] { First, Second });
            Assert.Equal(timestamps[0], timestamps[1]);
            using var observer = f.Factory.Services.CreateScope();
            var row = await ReadAsync(observer.ServiceProvider.GetRequiredService<FlowerShopDbContext>(), f.Single.Id);
            Assert.Equal(timestamps[0], row.ReadAt);
            Assert.Equal(timestamps[0], row.UpdatedAt);
        });
    }

    [Fact]
    public async Task ConcurrentMarkAll_ShouldCountEachRowOnlyOnce()
    {
        await WithFixtureAsync(async f =>
        {
            var start = new TaskCompletionSource<bool>(TaskCreationOptions.RunContinuationsAsynchronously);
            async Task<int> Run(DateTime time)
            {
                using var scope = f.Factory.Services.CreateScope();
                await start.Task;
                return (await Command(scope.ServiceProvider, time).MarkAllAsReadAsync(f.Alice.Id)).MarkedCount;
            }
            var a = Run(First);
            var b = Run(Second);
            start.SetResult(true);
            var counts = await Task.WhenAll(a, b);
            Assert.Equal(4, counts.Sum());
            Assert.All(counts, n => Assert.InRange(n, 0, 4));
            using var observer = f.Factory.Services.CreateScope();
            var sp = observer.ServiceProvider;
            Assert.Equal(0, (await sp.GetRequiredService<INotificationQueryService>().GetUnreadCountAsync(f.Alice.Id)).UnreadCount);
            var db = sp.GetRequiredService<FlowerShopDbContext>();
            foreach (var n in new[] { f.Single, f.Linked, f.LaterUpdated })
            {
                var row = await ReadAsync(db, n.Id);
                Assert.NotNull(row.ReadAt);
                Assert.Contains(row.ReadAt!.Value, new[] { First, Second });
            }
            Assert.Equal(f.Future.CreatedAt, (await ReadAsync(db, f.Future.Id)).ReadAt);
            Assert.Null((await ReadAsync(db, f.Foreign.Id)).ReadAt);
            Assert.Null((await ReadAsync(db, f.Malformed.Id)).ReadAt);
        });
    }

    [Fact]
    public async Task ConcurrentSingleAndAll_ShouldNotOverwriteWinningTimestamp()
    {
        await WithFixtureAsync(async f =>
        {
            var start = new TaskCompletionSource<bool>(TaskCreationOptions.RunContinuationsAsynchronously);
            async Task<DateTime?> One()
            {
                using var scope = f.Factory.Services.CreateScope();
                await start.Task;
                return (await Command(scope.ServiceProvider, First).MarkAsReadAsync(f.Alice.Id, f.Single.Id)).ReadAtUtc;
            }
            async Task<int> All()
            {
                using var scope = f.Factory.Services.CreateScope();
                await start.Task;
                return (await Command(scope.ServiceProvider, Second).MarkAllAsReadAsync(f.Alice.Id)).MarkedCount;
            }
            var one = One();
            var all = All();
            start.SetResult(true);
            await Task.WhenAll(one, all);
            var timestamp = await one;
            Assert.NotNull(timestamp);
            Assert.Contains(timestamp!.Value, new[] { First, Second });
            Assert.Equal(timestamp == First ? 3 : 4, await all);
            using var observer = f.Factory.Services.CreateScope();
            var sp = observer.ServiceProvider;
            var db = sp.GetRequiredService<FlowerShopDbContext>();
            var row = await ReadAsync(db, f.Single.Id);
            Assert.Equal(timestamp, row.ReadAt);
            Assert.Equal(timestamp, row.UpdatedAt);
            Assert.Equal(0, (await sp.GetRequiredService<INotificationQueryService>().GetUnreadCountAsync(f.Alice.Id)).UnreadCount);
        });
    }

    private static NotificationCommandService Command(IServiceProvider services, DateTime time)
        => new(services.GetRequiredService<INotificationWriteRepository>(),
            services.GetRequiredService<IUserAccessService>(), new FixedClock(time));

    private static Task<Notification> ReadAsync(FlowerShopDbContext db, Guid id)
        => db.Notifications.AsNoTracking().SingleAsync(x => x.Id == id);

    private static User NewUser(UserRole role, bool active = true) => new()
    {
        FullName = "Notification Command Test", Email = $"ncmd-{Guid.NewGuid():N}@example.invalid",
        PasswordHash = "not-used-for-login", Role = role, IsActive = active
    };

    private static Order NewOrder(Guid userId) => new()
    {
        UserId = userId, OrderCode = $"NC-{Guid.NewGuid():N}", Status = OrderStatus.Pending,
        RecipientName = "Test Customer", RecipientPhone = "0900000000",
        ShippingAddressLine = "Test Street", ShippingWard = "Ward", ShippingDistrict = "District",
        ShippingProvince = "Da Nang", ShippingCountryCode = "VN",
        Subtotal = 100m, TotalAmount = 100m, CreatedAt = Now.AddDays(-1)
    };

    private static Notification NewNotification(Guid userId, Order? order = null) => new()
    {
        UserId = userId, OrderId = order?.Id,
        Type = order is null ? NotificationType.System : NotificationType.Order,
        EventKind = order is null ? null : NotificationEventKind.OrderPlaced,
        Title = "Test Notification", Content = "Test content", CreatedAt = Now.AddMinutes(-1),
        TargetUrl = order is null ? null : $"/orders/{order.Id:D}"
    };

    private static async Task WithFixtureAsync(Func<Fixture, Task> action)
    {
        var connection = Environment.GetEnvironmentVariable("FLOWERSHOP_TEST_CONNECTION_STRING")
            ?? throw new InvalidOperationException("Missing FLOWERSHOP_TEST_CONNECTION_STRING.");
        using var factory = new TestApiFactory(connection);
        using var seed = factory.Services.CreateScope();
        var db = seed.ServiceProvider.GetRequiredService<FlowerShopDbContext>();
        var alice = NewUser(UserRole.Customer);
        var bob = NewUser(UserRole.Customer);
        var admin = NewUser(UserRole.Admin);
        var inactive = NewUser(UserRole.Customer, false);
        var aliceOrder = NewOrder(alice.Id);
        var bobOrder = NewOrder(bob.Id);
        var single = NewNotification(alice.Id); single.TargetUrl = "https://example.invalid";
        var linked = NewNotification(alice.Id, aliceOrder);
        var future = NewNotification(alice.Id); future.CreatedAt = Now.AddDays(1);
        var laterUpdated = NewNotification(alice.Id); laterUpdated.UpdatedAt = Now.AddDays(2);
        var alreadyRead = NewNotification(alice.Id);
        alreadyRead.ReadAt = Now.AddSeconds(-10); alreadyRead.UpdatedAt = Now.AddSeconds(-5);
        var foreign = NewNotification(bob.Id);
        // Valid FK + event constraint but wrong business owner: deliberately malformed data.
        var malformed = NewNotification(alice.Id, bobOrder);
        var users = new[] { alice.Id, bob.Id, admin.Id, inactive.Id };
        var orders = new[] { aliceOrder.Id, bobOrder.Id };
        var notifications = new[] { single.Id, linked.Id, future.Id, laterUpdated.Id, alreadyRead.Id, foreign.Id, malformed.Id };
        try
        {
            db.AddRange(alice, bob, admin, inactive, aliceOrder, bobOrder,
                single, linked, future, laterUpdated, alreadyRead, foreign, malformed);
            await db.SaveChangesAsync();
            db.ChangeTracker.Clear();
            // Commit before parallel requests so every independent connection can see fixtures.
            await action(new Fixture(factory, alice, bob, admin, inactive,
                single, linked, future, laterUpdated, alreadyRead, foreign, malformed));
        }
        finally
        {
            db.ChangeTracker.Clear();
            await db.Notifications.Where(x => notifications.Contains(x.Id)).ExecuteDeleteAsync();
            await db.Orders.Where(x => orders.Contains(x.Id)).ExecuteDeleteAsync();
            await db.Users.Where(x => users.Contains(x.Id)).ExecuteDeleteAsync();
        }
    }

    private sealed record Fixture(TestApiFactory Factory, User Alice, User Bob, User Admin, User Inactive,
        Notification Single, Notification Linked, Notification Future, Notification LaterUpdated,
        Notification AlreadyRead, Notification Foreign, Notification Malformed);

    private sealed class FixedClock(DateTime time) : TimeProvider
    {
        public override DateTimeOffset GetUtcNow() => new(time);
    }
}
