using FlowerShop.Application.Common.Exceptions;
using FlowerShop.Application.DTOs.Orders;
using FlowerShop.Application.Interfaces.Queries;
using FlowerShop.Domain.Entities;
using FlowerShop.Domain.Enums;
using FlowerShop.Infrastructure.Data;
using FlowerShop.IntegrationTests.Helpers;
using Microsoft.AspNetCore.Hosting;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Xunit;

namespace FlowerShop.IntegrationTests.Application;

public sealed class AdminRevenueQueryTests
{
    // 00:30 on 31/03/2001 in Vietnam: no other test has payments in this month.
    private static readonly DateTime Now = Utc(3, 30, 17, 30);

    [Fact]
    public async Task Revenue_ShouldCountKeptMoneyByVietnamDay()
    {
        using var baseFactory = new TestApiFactory(GetTestConnection());
        using var factory = baseFactory.WithWebHostBuilder(builder =>
            builder.ConfigureServices(services =>
            {
                services.RemoveAll<TimeProvider>();
                services.AddSingleton<TimeProvider>(new FixedClock(Now));
            }));
        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<FlowerShopDbContext>();
        var service = scope.ServiceProvider.GetRequiredService<IAdminOrderQueryService>();

        var suffix = Guid.NewGuid().ToString("N");
        User NewUser(UserRole role) => new()
        {
            FullName = "Revenue",
            Email = $"revenue-{role}-{suffix}@example.invalid",
            PasswordHash = "x",
            Role = role,
            IsActive = true
        };
        var admin = NewUser(UserRole.Admin);
        var customer = NewUser(UserRole.Customer);

        var number = 0;
        Order Paid(decimal amount, DateTime paidAt, PaymentStatus status = PaymentStatus.Paid) => new()
        {
            UserId = customer.Id,
            OrderCode = $"FS-R{number++}-{suffix[..20]}",
            Status = OrderStatus.Delivered,
            RecipientName = "Revenue",
            RecipientPhone = "0900000000",
            ShippingAddressLine = "1 Street",
            ShippingWard = "Ward",
            ShippingDistrict = "District",
            ShippingProvince = "Da Nang",
            ShippingCountryCode = "VN",
            Subtotal = amount,
            TotalAmount = amount,
            Payments =
            [
                new Payment
                {
                    Method = PaymentMethod.CashOnDelivery,
                    Status = status,
                    Amount = amount,
                    PaidAt = paidAt
                }
            ]
        };

        Order[] orders =
        [
            Paid(100m, Utc(3, 30, 17, 0)), // 31/03 00:00, today
            Paid(200m, Utc(3, 30, 16, 59)), // 30/03
            Paid(3200m, Utc(3, 24, 17, 0)), // 25/03, first of the 7 days
            Paid(6400m, Utc(3, 24, 16, 59)), // 24/03
            Paid(400m, Utc(2, 28, 17, 0)), // 01/03, this month but not in the 30 days
            Paid(800m, Utc(2, 28, 16, 59)), // 28/02
            Paid(12800m, Utc(3, 30, 17, 0), PaymentStatus.RefundPending),
            Paid(25600m, Utc(3, 30, 17, 0), PaymentStatus.Refunded)
        ];

        db.AddRange(admin, customer);
        db.Orders.AddRange(orders);
        await db.SaveChangesAsync();
        db.ChangeTracker.Clear();

        try
        {
            var revenue = await service.GetRevenueAsync(admin.Id);

            Assert.Equal(new RevenueTotalDto(100m, 1), revenue.Today);
            Assert.Equal(new RevenueTotalDto(3500m, 3), revenue.Last7Days);
            Assert.Equal(new RevenueTotalDto(10300m, 5), revenue.ThisMonth);
            Assert.Equal(30, revenue.Days.Count);
            Assert.Equal(new RevenueDayDto(new DateOnly(2001, 3, 2), 0m, 0), revenue.Days[0]);
            Assert.Equal(new RevenueDayDto(new DateOnly(2001, 3, 31), 100m, 1), revenue.Days[^1]);
            Assert.Equal(9900m, revenue.Days.Sum(x => x.Amount));

            var denied = await Assert.ThrowsAsync<BusinessException>(
                () => service.GetRevenueAsync(customer.Id));
            Assert.Equal("ADMIN_ACCESS_REQUIRED", denied.Message);
        }
        finally
        {
            var ids = orders.Select(x => x.Id).ToArray();
            await db.Payments.Where(x => ids.Contains(x.OrderId)).ExecuteDeleteAsync();
            await db.Orders.Where(x => ids.Contains(x.Id)).ExecuteDeleteAsync();
            await db.Users.Where(x => x.Id == admin.Id || x.Id == customer.Id).ExecuteDeleteAsync();
        }
    }

    private static DateTime Utc(int month, int day, int hour, int minute) =>
        new(2001, month, day, hour, minute, 0, DateTimeKind.Utc);

    private static string GetTestConnection()
    {
        var connection = Environment.GetEnvironmentVariable("FLOWERSHOP_TEST_CONNECTION_STRING")
            ?? throw new InvalidOperationException("Missing FLOWERSHOP_TEST_CONNECTION_STRING.");
        var sql = new SqlConnectionStringBuilder(connection);
        if (!string.Equals(sql.InitialCatalog, "FlowerShop_Test", StringComparison.OrdinalIgnoreCase)
            || sql.MultipleActiveResultSets)
            throw new InvalidOperationException("Use FlowerShop_Test with MARS disabled.");
        return connection;
    }

    private sealed class FixedClock(DateTime utcNow) : TimeProvider
    {
        public override DateTimeOffset GetUtcNow() => new(utcNow);
    }
}
