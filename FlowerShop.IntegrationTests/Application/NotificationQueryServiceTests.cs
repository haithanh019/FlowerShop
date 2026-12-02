using System.ComponentModel.DataAnnotations;
using System.Data.SqlTypes;
using FlowerShop.Application.Common.Exceptions;
using FlowerShop.Application.DTOs.Notifications;
using FlowerShop.Application.Interfaces.Queries;
using FlowerShop.Domain.Entities;
using FlowerShop.Domain.Enums;
using FlowerShop.Domain.Interfaces.Repositories;
using FlowerShop.Infrastructure.Data;
using FlowerShop.IntegrationTests.Helpers;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Xunit;

namespace FlowerShop.IntegrationTests.Application;

public sealed class NotificationQueryServiceTests
{
    private static readonly DateTime Now = new(2026, 11, 30, 10, 0, 0, DateTimeKind.Utc);

    [Fact]
    public async Task Queries_ShouldFilterBeforePaginationAndProtectOwnership()
    {
        using var factory = new TestApiFactory(Connection());
        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<FlowerShopDbContext>();
        var repository = scope.ServiceProvider.GetRequiredService<INotificationReadRepository>();
        var service = scope.ServiceProvider.GetRequiredService<INotificationQueryService>();
        var alice = NewUser(); var bob = NewUser(); var emptyUser = NewUser();
        var ownOrder = NewOrder(alice.Id); var foreignOrder = NewOrder(bob.Id);
        var older = NewRow(alice.Id, NotificationType.Order, Now.AddDays(-2));
        var tieA = NewRow(alice.Id, NotificationType.Order, Now.AddDays(-1));
        var tieB = NewRow(alice.Id, NotificationType.Order, Now.AddDays(-1));
        var read = NewRow(alice.Id, NotificationType.Order, Now, read: true);
        var payment = NewRow(alice.Id, NotificationType.Payment, Now.AddMinutes(1));
        var other = NewRow(bob.Id, NotificationType.Order, Now.AddMinutes(2));
        var linked = NewRow(alice.Id, NotificationType.Order, Now.AddMinutes(3));
        linked.OrderId = ownOrder.Id; linked.EventKind = NotificationEventKind.OrderPlaced;
        linked.TargetUrl = $"/orders/{ownOrder.Id:D}";
        // Intentionally corrupt synthetic recipient: existing single-column FKs permit it.
        // The read boundary must not expose the foreign order or its notification content.
        var malformed = NewRow(alice.Id, NotificationType.Order, Now.AddMinutes(4));
        malformed.OrderId = foreignOrder.Id; malformed.EventKind = NotificationEventKind.OrderPlaced;
        malformed.TargetUrl = $"/orders/{foreignOrder.Id:D}";

        await using var tx = await db.Database.BeginTransactionAsync();
        try
        {
            db.AddRange(alice, bob, emptyUser, ownOrder, foreignOrder);
            db.Notifications.AddRange(older, tieA, tieB, read, payment, other, linked, malformed);
            await db.SaveChangesAsync(); db.ChangeTracker.Clear();

            var expected = new[] { older, tieA, tieB, linked }
                .OrderByDescending(x => x.CreatedAt)
                .ThenByDescending(x => new SqlGuid(x.Id.ToByteArray()))
                .Select(x => x.Id).ToArray();
            var filter = new NotificationQueryDto { IsRead = false, Type = NotificationType.Order, PageSize = 2 };
            var first = await service.GetMyPageAsync(alice.Id, filter);
            Assert.Equal(4, first.TotalCount); Assert.Equal(2, first.TotalPages);
            Assert.Equal(expected.Take(2).ToArray(), first.Items.Select(x => x.NotificationId).ToArray());
            filter.Page = 2;
            var second = await service.GetMyPageAsync(alice.Id, filter);
            Assert.Equal(expected.Skip(2).ToArray(), second.Items.Select(x => x.NotificationId).ToArray());
            filter.Page = 3;
            var beyond = await service.GetMyPageAsync(alice.Id, filter);
            Assert.Empty(beyond.Items); Assert.Equal(4, beyond.TotalCount);

            var all = await service.GetMyPageAsync(alice.Id, new NotificationQueryDto());
            Assert.Equal(6, all.TotalCount);
            Assert.DoesNotContain(all.Items, x => x.NotificationId == malformed.Id || x.NotificationId == other.Id);
            Assert.All(all.Items, x => Assert.Equal(DateTimeKind.Utc, x.CreatedAtUtc.Kind));
            Assert.Equal(linked.TargetUrl, Assert.Single(all.Items, x => x.NotificationId == linked.Id).TargetUrl);
            var readPage = await service.GetMyPageAsync(alice.Id, new NotificationQueryDto { IsRead = true });
            var readDto = Assert.Single(readPage.Items);
            Assert.Equal(read.Id, readDto.NotificationId); Assert.True(readDto.IsRead);
            Assert.Equal(DateTimeKind.Utc, readDto.ReadAtUtc!.Value.Kind);
            var paymentPage = await service.GetMyPageAsync(alice.Id, new NotificationQueryDto { Type = NotificationType.Payment });
            Assert.Equal(payment.Id, Assert.Single(paymentPage.Items).NotificationId);
            Assert.Equal(5, (await service.GetUnreadCountAsync(alice.Id)).UnreadCount);
            Assert.Equal(1, (await service.GetUnreadCountAsync(bob.Id)).UnreadCount);
            Assert.Equal(other.Id, Assert.Single((await service.GetMyPageAsync(bob.Id, new NotificationQueryDto())).Items).NotificationId);
            var empty = await service.GetMyPageAsync(emptyUser.Id, new NotificationQueryDto());
            Assert.Empty(empty.Items); Assert.Equal(0, empty.TotalCount); Assert.Equal(0, empty.TotalPages);
            Assert.Equal(0, (await service.GetUnreadCountAsync(emptyUser.Id)).UnreadCount);
            var direct = await repository.GetCustomerPageAsync(alice.Id, null, null, 1, 10);
            Assert.Equal(6, direct.TotalCount);
            Assert.Empty(db.ChangeTracker.Entries());
        }
        finally { await tx.RollbackAsync(); }
    }

    [Fact]
    public async Task Queries_ShouldRejectUnauthorizedAndInvalidInputs()
    {
        using var factory = new TestApiFactory(Connection());
        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<FlowerShopDbContext>();
        var repository = scope.ServiceProvider.GetRequiredService<INotificationReadRepository>();
        var service = scope.ServiceProvider.GetRequiredService<INotificationQueryService>();
        var customer = NewUser(); var admin = NewUser(UserRole.Admin); var disabled = NewUser(active: false);
        await using var tx = await db.Database.BeginTransactionAsync();
        try
        {
            db.Users.AddRange(customer, admin, disabled);
            await db.SaveChangesAsync(); db.ChangeTracker.Clear();
            foreach (var id in new[] { admin.Id, disabled.Id, Guid.NewGuid() })
            {
                var listError = await Assert.ThrowsAsync<BusinessException>(() => service.GetMyPageAsync(id, new NotificationQueryDto()));
                var countError = await Assert.ThrowsAsync<BusinessException>(() => service.GetUnreadCountAsync(id));
                Assert.Equal(BusinessErrorType.Unauthorized, listError.ErrorType);
                Assert.Equal(BusinessErrorType.Unauthorized, countError.ErrorType);
                Assert.Equal("CUSTOMER_ACCESS_REQUIRED", listError.Message);
                Assert.Equal("CUSTOMER_ACCESS_REQUIRED", countError.Message);
            }
            Assert.Equal("USER_ID_REQUIRED", (await Assert.ThrowsAsync<ValidationException>(() => service.GetUnreadCountAsync(Guid.Empty))).Message);
            Assert.Equal("USER_ID_REQUIRED", (await Assert.ThrowsAsync<ValidationException>(() => service.GetMyPageAsync(Guid.Empty, new NotificationQueryDto()))).Message);
            var invalid = new (NotificationQueryDto Query, string Code)[]
            {
                (new() { Page = 0 }, "INVALID_PAGE"),
                (new() { PageSize = 51 }, "INVALID_PAGE_SIZE"),
                (new() { Type = NotificationType.Unknown }, "INVALID_NOTIFICATION_TYPE"),
                (new() { Page = int.MaxValue, PageSize = 50 }, "PAGINATION_OFFSET_TOO_LARGE")
            };
            foreach (var item in invalid)
                Assert.Equal(item.Code, (await Assert.ThrowsAsync<ValidationException>(() => service.GetMyPageAsync(customer.Id, item.Query))).Message);
            await Assert.ThrowsAsync<ArgumentOutOfRangeException>(() => repository.GetCustomerPageAsync(customer.Id, null, null, 0, 10));
            await Assert.ThrowsAsync<ArgumentOutOfRangeException>(() => repository.GetCustomerPageAsync(customer.Id, null, null, 1, 51));
            await Assert.ThrowsAsync<ArgumentOutOfRangeException>(() => repository.GetCustomerPageAsync(customer.Id, null, null, int.MaxValue, 50));
            await Assert.ThrowsAsync<ArgumentOutOfRangeException>(() => repository.GetCustomerPageAsync(customer.Id, null, (NotificationType)999, 1, 10));
            await Assert.ThrowsAsync<ArgumentException>(() => repository.GetUnreadCountAsync(Guid.Empty));
            Assert.Empty(db.ChangeTracker.Entries());
        }
        finally { await tx.RollbackAsync(); }
    }

    private static User NewUser(UserRole role = UserRole.Customer, bool active = true) => new()
    {
        FullName = "Notification Query Test", Email = $"nq-{Guid.NewGuid():N}@example.invalid",
        PasswordHash = "not-used-for-login", Role = role, IsActive = active
    };

    private static Notification NewRow(Guid userId, NotificationType type, DateTime created, bool read = false) => new()
    {
        UserId = userId, Type = type, Title = "Test notification", Content = "Test content",
        CreatedAt = created, ReadAt = read ? created.AddMinutes(1) : null
    };

    private static Order NewOrder(Guid userId) => new()
    {
        UserId = userId, OrderCode = $"NQ-{Guid.NewGuid():N}", Status = OrderStatus.Pending,
        RecipientName = "Test customer", RecipientPhone = "0900000000", ShippingAddressLine = "Test street",
        ShippingWard = "Ward", ShippingDistrict = "District", ShippingProvince = "Da Nang", ShippingCountryCode = "VN",
        Subtotal = 100m, ShippingFee = 0m, DiscountAmount = 0m, TotalAmount = 100m
    };

    private static string Connection() => Environment.GetEnvironmentVariable("FLOWERSHOP_TEST_CONNECTION_STRING")
        ?? throw new InvalidOperationException("Missing FLOWERSHOP_TEST_CONNECTION_STRING.");
}
