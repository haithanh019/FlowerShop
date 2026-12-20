using FlowerShop.Domain.Entities;
using FlowerShop.Domain.Enums;
using FlowerShop.Infrastructure.Data;
using FlowerShop.IntegrationTests.Helpers;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Xunit;

namespace FlowerShop.IntegrationTests.Infrastructure;

public sealed class NotificationSchemaTests
{
    [Fact]
    public async Task ValidOrderEvents_ShouldBePersisted()
    {
        await WithFixtureAsync(async (db, user, order) =>
        {
            foreach (var kind in
                Enum.GetValues<NotificationEventKind>())
            {
                var type =
                    kind >= NotificationEventKind.CodPaymentCollected
                        ? NotificationType.Payment
                        : NotificationType.Order;

                db.Notifications.Add(CreateNotification(
                    user.Id,
                    order.Id,
                    kind,
                    type));
            }

            await db.SaveChangesAsync();

            var notifications = await db.Notifications
                .AsNoTracking()
                .Where(x => x.OrderId == order.Id)
                .ToListAsync();

            Assert.Equal(11, notifications.Count);
            Assert.All(
                notifications,
                x => Assert.Equal(user.Id, x.UserId));
        });
    }

    [Fact]
    public async Task LegacyNotifications_ShouldAllowNullOrderEvent()
    {
        await WithFixtureAsync(async (db, user, _) =>
        {
            db.Notifications.AddRange(
                CreateNotification(
                    user.Id,
                    null,
                    null,
                    NotificationType.System),
                CreateNotification(
                    user.Id,
                    null,
                    null,
                    NotificationType.Promotion));

            await db.SaveChangesAsync();

            var count = await db.Notifications
                .CountAsync(x =>
                    x.UserId == user.Id &&
                    x.OrderId == null &&
                    x.EventKind == null);

            Assert.Equal(2, count);
        });
    }

    [Theory]
    [InlineData(true, null, 1)]
    [InlineData(false, 1, 1)]
    [InlineData(true, 0, 1)]
    [InlineData(true, 999, 1)]
    [InlineData(true, 7, 1)]
    [InlineData(true, 8, 1)]
    [InlineData(true, 12, 2)]
    [InlineData(true, 1, 2)]
    [InlineData(true, 1, 3)]
    [InlineData(true, 1, 4)]
    [InlineData(false, null, 0)]
    public async Task InvalidOrderEvent_ShouldViolateCheckConstraint(
        bool hasOrder,
        int? eventKind,
        int type)
    {
        await WithFixtureAsync(async (db, user, order) =>
        {
            NotificationEventKind? kind = eventKind.HasValue
                ? (NotificationEventKind)eventKind.Value
                : null;

            db.Notifications.Add(CreateNotification(
                user.Id,
                hasOrder ? order.Id : null,
                kind,
                (NotificationType)type));

            var exception =
                await Assert.ThrowsAsync<DbUpdateException>(
                    () => db.SaveChangesAsync());

            var sqlException =
                Assert.IsType<SqlException>(
                    exception.InnerException);

            Assert.Equal(547, sqlException.Number);

            Assert.Contains(
                type == 0
                    ? "CK_Notifications_Type"
                    : "CK_Notifications_OrderEvent",
                sqlException.Message);
        });
    }

    [Fact]
    public async Task DuplicateOrderEvent_ShouldViolateUniqueIndex()
    {
        await WithFixtureAsync(async (db, user, order) =>
        {
            db.Notifications.Add(CreateNotification(
                user.Id,
                order.Id,
                NotificationEventKind.OrderPlaced,
                NotificationType.Order));

            await db.SaveChangesAsync();

            db.Notifications.Add(CreateNotification(
                user.Id,
                order.Id,
                NotificationEventKind.OrderPlaced,
                NotificationType.Order));

            var exception =
                await Assert.ThrowsAsync<DbUpdateException>(
                    () => db.SaveChangesAsync());

            var sqlException =
                Assert.IsType<SqlException>(
                    exception.InnerException);

            Assert.Contains(
                sqlException.Number,
                new[] { 2601, 2627 });

            Assert.Contains(
                "UX_Notifications_OrderId_EventKind",
                sqlException.Message);
        });
    }

    [Fact]
    public async Task NonexistentOrder_ShouldViolateForeignKey()
    {
        await WithFixtureAsync(async (db, user, _) =>
        {
            db.Notifications.Add(CreateNotification(
                user.Id,
                Guid.NewGuid(),
                NotificationEventKind.OrderPlaced,
                NotificationType.Order));

            var exception =
                await Assert.ThrowsAsync<DbUpdateException>(
                    () => db.SaveChangesAsync());

            var sqlException =
                Assert.IsType<SqlException>(
                    exception.InnerException);

            Assert.Equal(547, sqlException.Number);

            Assert.Contains(
                "FK_Notifications_Orders_OrderId",
                sqlException.Message);
        });
    }

    [Fact]
    public async Task OrderWithNotification_ShouldNotCascadeDelete()
    {
        await WithFixtureAsync(async (db, user, order) =>
        {
            db.Notifications.Add(CreateNotification(
                user.Id,
                order.Id,
                NotificationEventKind.OrderPlaced,
                NotificationType.Order));

            await db.SaveChangesAsync();

            var exception =
                await Assert.ThrowsAsync<SqlException>(
                    async () =>
                    {
                        await db.Orders
                            .Where(x => x.Id == order.Id)
                            .ExecuteDeleteAsync();
                    });

            Assert.Equal(547, exception.Number);

            Assert.Contains(
                "FK_Notifications_Orders_OrderId",
                exception.Message);

            Assert.True(await db.Orders
                .AnyAsync(x => x.Id == order.Id));
        });
    }

    private static Notification CreateNotification(
        Guid userId,
        Guid? orderId,
        NotificationEventKind? eventKind,
        NotificationType type)
    {
        return new Notification
        {
            UserId = userId,
            OrderId = orderId,
            Type = type,
            EventKind = eventKind,
            Title = "Notification schema test",
            Content = "Integration test content."
        };
    }

    private static async Task WithFixtureAsync(
        Func<FlowerShopDbContext, User, Order, Task> action)
    {
        using var factory = new TestApiFactory(Connection());
        using var scope = factory.Services.CreateScope();

        var db = scope.ServiceProvider
            .GetRequiredService<FlowerShopDbContext>();

        var user = new User
        {
            FullName = "Notification Schema Test",
            Email = $"notification-{Guid.NewGuid():N}@example.invalid",
            PasswordHash = "not-used-for-login",
            Role = UserRole.Customer,
            IsActive = true
        };

        var order = new Order
        {
            UserId = user.Id,
            OrderCode = $"NTF-{Guid.NewGuid():N}",
            Status = OrderStatus.Pending,
            RecipientName = "Test Customer",
            RecipientPhone = "0900000000",
            ShippingAddressLine = "Test Street",
            ShippingWard = "Ward",
            ShippingDistrict = "District",
            ShippingProvince = "Da Nang",
            ShippingCountryCode = "VN",
            Subtotal = 100m,
            ShippingFee = 0m,
            DiscountAmount = 0m,
            TotalAmount = 100m
        };

        try
        {
            db.AddRange(user, order);

            await db.SaveChangesAsync();

            db.ChangeTracker.Clear();

            await action(db, user, order);
        }
        finally
        {
            db.ChangeTracker.Clear();

            await db.Notifications
                .Where(x => x.UserId == user.Id)
                .ExecuteDeleteAsync();

            await db.Orders
                .Where(x => x.Id == order.Id)
                .ExecuteDeleteAsync();

            await db.Users
                .Where(x => x.Id == user.Id)
                .ExecuteDeleteAsync();
        }
    }

    private static string Connection()
    {
        return Environment.GetEnvironmentVariable(
            "FLOWERSHOP_TEST_CONNECTION_STRING")
            ?? throw new InvalidOperationException(
                "Missing FLOWERSHOP_TEST_CONNECTION_STRING.");
    }
}