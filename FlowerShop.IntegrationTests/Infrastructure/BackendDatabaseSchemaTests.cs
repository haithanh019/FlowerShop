using FlowerShop.Infrastructure.Data;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace FlowerShop.IntegrationTests.Infrastructure;

public sealed class BackendDatabaseSchemaTests
{
    private static readonly string[] ExpectedMigrations =
    [
        "20261108155036_InitialCreate",
        "20261117124704_AddCheckoutRequestFingerprint",
        "20261124130728_AddVoucherUsageCompositeIndex",
        "20261130052813_AddReviewModerationSupport",
        "20261130102622_AddNotificationOrderEventSupport",
        "20261220140333_AddOnlinePaymentSupport",
        "20261220142551_AddPaymentRefunds",
        "20261220143736_AddOutboxMessages",
        "20261220144359_AddAccountTokens",
        "20261221065634_AddChatMessages"
    ];

    private static readonly string[] ExpectedTables =
    ["AccountTokens", "CartItems", "Carts", "Categories", "ChatMessages", "Notifications", "OrderItems", "Orders",
        "OutboxMessages", "PaymentAttempts", "Payments", "ProductImages", "Products", "Reviews", "UserAddresses", "Users", "Vouchers"];

    [Fact]
    public void Model_ShouldMatchReviewedMigrationSnapshot()
    {
        // No connection is opened by this test. Placeholder is intentionally unusable.
        using var db = CreateDb("Server=localhost;Database=FlowerShop_Test;Integrated Security=true;MultipleActiveResultSets=false;");
        Assert.Equal(ExpectedMigrations, db.Database.GetMigrations().ToArray());
        Assert.False(db.Database.HasPendingModelChanges(), "EF model differs from the last migration snapshot.");
        var tables = db.Model.GetRelationalModel().Tables.Select(x => x.Name)
            .OrderBy(x => x, StringComparer.Ordinal).ToArray();
        Assert.Equal(ExpectedTables, tables);
    }

    [Fact]
    public async Task Database_ShouldHaveExactlyReviewedMigrations()
    {
        await using var db = CreateDb(TestConnection());
        Assert.Equal(ExpectedMigrations, (await db.Database.GetAppliedMigrationsAsync()).ToArray());
        Assert.Empty(await db.Database.GetPendingMigrationsAsync());
    }

    [Fact]
    public async Task DatabaseColumns_ShouldMatchRelationalModel()
    {
        await using var db = CreateDb(TestConnection());
        var model = db.Model.GetRelationalModel();
        var tables = model.Tables.Select(t => (Schema: t.Schema ?? "dbo", t.Name)).ToHashSet();
        var expected = model.Tables.SelectMany(t => t.Columns.Select(c =>
            ColumnSignature(t.Schema ?? "dbo", t.Name, c.Name, c.StoreType, c.IsNullable)))
            .OrderBy(x => x, StringComparer.Ordinal).ToArray();

        await db.Database.OpenConnectionAsync();
        await using var command = db.Database.GetDbConnection().CreateCommand();
        command.CommandText = """
            SELECT s.name, t.name, c.name,
                CASE
                    WHEN ty.name IN ('nvarchar','nchar') THEN ty.name + '(' +
                        CASE WHEN c.max_length = -1 THEN 'max' ELSE CONVERT(varchar(10), c.max_length / 2) END + ')'
                    WHEN ty.name IN ('varchar','char','varbinary','binary') THEN ty.name + '(' +
                        CASE WHEN c.max_length = -1 THEN 'max' ELSE CONVERT(varchar(10), c.max_length) END + ')'
                    WHEN ty.name IN ('decimal','numeric') THEN ty.name + '(' + CONVERT(varchar(10), c.precision) + ',' + CONVERT(varchar(10), c.scale) + ')'
                    WHEN ty.name IN ('datetime2','datetimeoffset','time') THEN ty.name + '(' + CONVERT(varchar(10), c.scale) + ')'
                    ELSE ty.name
                END AS StoreType,
                c.is_nullable
            FROM sys.tables t
            JOIN sys.schemas s ON s.schema_id = t.schema_id
            JOIN sys.columns c ON c.object_id = t.object_id
            JOIN sys.types ty ON ty.user_type_id = c.user_type_id
            WHERE t.is_ms_shipped = 0;
            """;
        var actual = new List<string>();
        await using var reader = await command.ExecuteReaderAsync();
        while (await reader.ReadAsync())
        {
            var schema = reader.GetString(0);
            var table = reader.GetString(1);
            if (tables.Contains((schema, table)))
                actual.Add(ColumnSignature(schema, table, reader.GetString(2), reader.GetString(3), reader.GetBoolean(4)));
        }
        Assert.Equal(expected, actual.OrderBy(x => x, StringComparer.Ordinal).ToArray());
    }

    private static string ColumnSignature(string schema, string table, string column, string storeType, bool nullable)
        => $"{schema}.{table}.{column}|{storeType.Replace(" ", string.Empty, StringComparison.Ordinal).ToLowerInvariant()}|nullable={nullable}";

    private static FlowerShopDbContext CreateDb(string connection) => new(
        new DbContextOptionsBuilder<FlowerShopDbContext>().UseSqlServer(connection).Options);

    private static string TestConnection()
    {
        var connection = Environment.GetEnvironmentVariable("FLOWERSHOP_TEST_CONNECTION_STRING")
            ?? throw new InvalidOperationException("Missing FLOWERSHOP_TEST_CONNECTION_STRING.");
        var sql = new SqlConnectionStringBuilder(connection);
        if (!string.Equals(sql.InitialCatalog, "FlowerShop_Test", StringComparison.OrdinalIgnoreCase) || sql.MultipleActiveResultSets)
            throw new InvalidOperationException("Use FlowerShop_Test with MARS disabled.");
        return sql.ConnectionString;
    }
}
