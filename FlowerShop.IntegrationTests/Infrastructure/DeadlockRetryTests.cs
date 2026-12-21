using FlowerShop.Domain.Common;
using FlowerShop.Domain.Entities;
using FlowerShop.Domain.Enums;
using FlowerShop.Domain.Interfaces.Repositories;
using FlowerShop.Infrastructure.Data;
using FlowerShop.Infrastructure.DependencyInjection;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Xunit;

namespace FlowerShop.IntegrationTests.Infrastructure;

public sealed class DeadlockRetryTests
{
    // Whichever row the statement locks first, one of the two orders makes a deadlock.
    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task MarkingAsRead_ShouldRunAgainAfterADeadlock(bool reverse)
    {
        var connection = Environment.GetEnvironmentVariable("FLOWERSHOP_TEST_CONNECTION_STRING")
            ?? throw new InvalidOperationException("Missing FLOWERSHOP_TEST_CONNECTION_STRING.");
        if (!string.Equals(new SqlConnectionStringBuilder(connection).InitialCatalog, "FlowerShop_Test",
                StringComparison.OrdinalIgnoreCase))
            throw new InvalidOperationException("Use FlowerShop_Test.");

        var services = new ServiceCollection();
        services.AddInfrastructure(connection);
        await using var provider = services.BuildServiceProvider(validateScopes: true);
        await using var scope = provider.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<FlowerShopDbContext>();
        var chat = scope.ServiceProvider.GetRequiredService<IChatRepository>();
        var notifications = scope.ServiceProvider.GetRequiredService<INotificationWriteRepository>();

        var now = DateTime.UtcNow;
        var user = new User
        {
            FullName = "Deadlock Test",
            Email = $"deadlock-{Guid.NewGuid():N}@example.invalid",
            PasswordHash = "test-only-not-for-login",
            Role = UserRole.Customer
        };
        var messages = Enumerable.Range(1, 2).Select(x => new ChatMessage
        {
            CustomerId = user.Id,
            Content = "Tin " + x,
            CreatedAt = now.AddMinutes(-x)
        }).ToArray();
        var notices = Enumerable.Range(1, 2).Select(x => new Notification
        {
            UserId = user.Id,
            Type = NotificationType.System,
            Title = "Thông báo",
            Content = "Nội dung " + x,
            CreatedAt = now.AddMinutes(-x)
        }).ToArray();
        try
        {
            db.Add(user);
            db.AddRange(messages);
            db.AddRange(notices);
            await db.SaveChangesAsync();
            db.ChangeTracker.Clear();

            Assert.Equal(2, await ConflictAsync(connection, "ChatMessages", messages, reverse,
                () => chat.MarkReadAsync(user.Id, readByShop: true, now)));
            Assert.Equal(2, await ConflictAsync(connection, "Notifications", notices, reverse,
                () => notifications.MarkAllAsReadAsync(user.Id, now)));
        }
        finally
        {
            db.ChangeTracker.Clear();
            await db.ChatMessages.Where(x => x.CustomerId == user.Id).ExecuteDeleteAsync();
            await db.Notifications.Where(x => x.UserId == user.Id).ExecuteDeleteAsync();
            await db.Users.Where(x => x.Id == user.Id).ExecuteDeleteAsync();
        }
    }

    // Another transaction holds one row, waits until the statement stands in its queue, then asks for the other row.
    private static async Task<int> ConflictAsync(string connection, string table, BaseEntity[] rows, bool reverse,
        Func<Task<int>> statement)
    {
        var ids = (reverse ? rows.Reverse() : rows).Select(x => x.Id).ToArray();
        await using var sql = new SqlConnection(connection);
        await sql.OpenAsync();
        await using var command = sql.CreateCommand();
        string Lock(Guid id) => $"UPDATE {table} SET UpdatedAt = UpdatedAt WHERE Id = '{id}';";

        command.CommandText = "SET DEADLOCK_PRIORITY HIGH; BEGIN TRAN; " + Lock(ids[0]);
        await command.ExecuteNonQueryAsync();
        var running = statement();
        command.CommandText = "SELECT COUNT(*) FROM sys.dm_exec_requests WHERE blocking_session_id = @@SPID;";
        while ((int)(await command.ExecuteScalarAsync())! == 0 && !running.IsCompleted) await Task.Delay(20);
        command.CommandText = Lock(ids[1]) + " ROLLBACK;";
        await command.ExecuteNonQueryAsync();
        return await running.WaitAsync(TimeSpan.FromSeconds(10));
    }
}
