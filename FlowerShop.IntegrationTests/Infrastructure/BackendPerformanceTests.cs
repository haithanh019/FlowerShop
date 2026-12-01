using System.Data.Common;
using FlowerShop.Application.Queries;
using FlowerShop.Domain.Entities;
using FlowerShop.Domain.Enums;
using FlowerShop.Infrastructure.Data;
using FlowerShop.Infrastructure.Repositories;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;
using Xunit;

namespace FlowerShop.IntegrationTests.Infrastructure;

public sealed class BackendPerformanceTests
{
    private const int FixtureSize = 8;

    [Theory]
    [InlineData(1)]
    [InlineData(FixtureSize)]
    public Task Cart_ShouldHaveConstantQueryBudget(int size) => WithFixtureAsync(size, async f =>
    {
        var counter = new CommandCounter();
        await using var db = Open(f.Connection, counter);
        var service = new CartQueryService(new GenericRepository<Cart>(db),
            new GenericRepository<CartItem>(db), new GenericRepository<Product>(db),
            new GenericRepository<ProductImage>(db));
        var cart = await service.GetByUserIdAsync(f.UserId);
        Assert.Equal(size, cart.Items.Count);
        Assert.Equal(size, cart.TotalQuantity);
        Assert.Equal(size * 100000m, cart.Subtotal);
        Assert.Equal(4, counter.Readers);
        Assert.Equal(0, counter.OtherCommands);
        Assert.Empty(db.ChangeTracker.Entries());
    });

    [Fact]
    public Task OrderLists_ShouldHaveBoundedSplitQueryBudget() => WithFixtureAsync(FixtureSize, async f =>
    {
        foreach (var size in new[] { 1, FixtureSize })
        {
            var counter = new CommandCounter();
            await using var db = Open(f.Connection, counter);
            var customer = await new OrderReadRepository(db).GetPageByUserIdAsync(f.UserId, 1, size);
            Assert.Equal(FixtureSize, customer.TotalCount);
            Assert.Equal(size, customer.Orders.Count);
            Assert.All(customer.Orders, o => { Assert.Single(o.Items); Assert.Single(o.Payments); });
            Assert.Equal(4, counter.Readers);
            Assert.Equal(0, counter.OtherCommands);
            Assert.Empty(db.ChangeTracker.Entries());

            counter.Reset();
            var admin = await new AdminOrderReadRepository(db).GetPageAsync(null, f.UserId, null, 1, size);
            Assert.Equal(FixtureSize, admin.TotalCount);
            Assert.Equal(size, admin.Orders.Count);
            Assert.All(admin.Orders, o =>
            {
                Assert.Equal(f.UserId, o.User.Id);
                Assert.Single(o.Items); Assert.Single(o.Payments);
            });
            Assert.Equal(4, counter.Readers);
            Assert.Equal(0, counter.OtherCommands);
            Assert.Empty(db.ChangeTracker.Entries());
        }
    });

    [Fact]
    public Task NotificationAndReviewPages_ShouldHaveConstantQueryBudget() => WithFixtureAsync(FixtureSize, async f =>
    {
        foreach (var size in new[] { 1, FixtureSize })
        {
            var counter = new CommandCounter();
            await using var db = Open(f.Connection, counter);
            var notifications = new NotificationReadRepository(db);
            var page = await notifications.GetCustomerPageAsync(f.UserId, false, NotificationType.Order, 1, size);
            Assert.Equal(FixtureSize, page.TotalCount);
            Assert.Equal(size, page.Rows.Count);
            Assert.Equal(2, counter.Readers);
            Assert.Equal(0, counter.OtherCommands);
            Assert.Empty(db.ChangeTracker.Entries());

            counter.Reset();
            Assert.Equal(FixtureSize, await notifications.GetUnreadCountAsync(f.UserId));
            Assert.Equal(1, counter.Readers);
            Assert.Equal(0, counter.OtherCommands);

            counter.Reset();
            var reviews = await new ReviewReadRepository(db).GetCustomerPageAsync(f.UserId, ReviewStatus.Published, 1, size);
            Assert.Equal(FixtureSize, reviews.TotalCount);
            Assert.Equal(size, reviews.Rows.Count);
            Assert.All(reviews.Rows, x =>
            {
                Assert.Equal(f.UserId, x.OrderItem.Order.UserId);
                Assert.Equal(x.ProductId, x.Product.Id);
            });
            Assert.Equal(2, counter.Readers);
            Assert.Equal(0, counter.OtherCommands);
            Assert.Empty(db.ChangeTracker.Entries());
        }
    });

    [Fact]
    public Task CatalogRating_ShouldComposeAndExecuteAsOneQuery() => WithFixtureAsync(FixtureSize, async f =>
    {
        foreach (var size in new[] { 1, FixtureSize })
        {
            var counter = new CommandCounter();
            await using var db = Open(f.Connection, counter);
            var query = new ProductRatingReadRepository(db).QueryActiveProducts()
                .Where(x => x.Product.CategoryId == f.CategoryId && x.ReviewCount >= 1)
                .OrderByDescending(x => x.AverageRating).ThenBy(x => x.Product.Id)
                .Take(size);
            var rows = await query.ToListAsync();
            Assert.Equal(size, rows.Count);
            Assert.All(rows, x => { Assert.Equal(5m, x.AverageRating); Assert.Equal(1, x.ReviewCount); });
            Assert.Equal(1, counter.Readers);
            Assert.Equal(0, counter.OtherCommands);
            Assert.Empty(db.ChangeTracker.Entries());
        }
    });

    [Fact]
    public Task ParallelStockDecrements_ShouldNotOversell() => WithFixtureAsync(1, async f =>
    {
        const int attempts = 12;
        const int initial = 5;
        using var timeout = new CancellationTokenSource(TimeSpan.FromSeconds(60));
        var ready = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
        var arrivals = 0;
        async Task<bool> AttemptAsync()
        {
            await using var db = Open(f.Connection);
            await db.Database.OpenConnectionAsync(timeout.Token);
            if (Interlocked.Increment(ref arrivals) == attempts) ready.TrySetResult();
            await ready.Task.WaitAsync(timeout.Token);
            return await new ProductStockRepository(db).TryDecreaseAsync(f.ProductIds[0], 1, timeout.Token);
        }
        var results = await Task.WhenAll(Enumerable.Range(0, attempts).Select(_ => AttemptAsync()));
        Assert.Equal(attempts, arrivals);
        Assert.Equal(initial, results.Count(x => x));
        Assert.Equal(attempts - initial, results.Count(x => !x));
        await using var check = Open(f.Connection);
        var stock = await check.Products.Where(x => x.Id == f.ProductIds[0]).Select(x => x.StockQuantity).SingleAsync(timeout.Token);
        Assert.Equal(0, stock);
    });

    private static FlowerShopDbContext Open(string connection, CommandCounter? counter = null)
    {
        var options = new DbContextOptionsBuilder<FlowerShopDbContext>().UseSqlServer(connection);
        if (counter is not null) options.AddInterceptors(counter);
        return new FlowerShopDbContext(options.Options);
    }

    private static string Connection()
    {
        var raw = Environment.GetEnvironmentVariable("FLOWERSHOP_TEST_CONNECTION_STRING")
            ?? throw new InvalidOperationException("Missing FLOWERSHOP_TEST_CONNECTION_STRING.");
        var builder = new SqlConnectionStringBuilder(raw);
        if (!string.Equals(builder.InitialCatalog, "FlowerShop_Test", StringComparison.OrdinalIgnoreCase) || builder.MultipleActiveResultSets)
            throw new InvalidOperationException("Use FlowerShop_Test with MARS disabled.");
        return builder.ConnectionString;
    }

    private static async Task WithFixtureAsync(int size, Func<Fixture, Task> action)
    {
        var connection = Connection();
        await using var db = Open(connection);
        var user = new User { FullName = "Performance fixture", Email = $"perf-{Guid.NewGuid():N}@example.invalid",
            PasswordHash = "not-used-for-login", Role = UserRole.Customer, IsActive = true };
        var category = new Category { Name = "Performance fixture", Slug = $"perf-cat-{Guid.NewGuid():N}" };
        var cart = new Cart { UserId = user.Id };
        var products = Enumerable.Range(0, size).Select(_ => new Product
        {
            CategoryId = category.Id, Name = "Rose", Slug = $"perf-product-{Guid.NewGuid():N}",
            Price = 100000m, StockQuantity = 5, IsActive = true
        }).ToArray();
        var productIds = products.Select(x => x.Id).ToArray();
        var orders = products.Select(p => new Order
        {
            UserId = user.Id, OrderCode = $"PF-{Guid.NewGuid():N}", Status = OrderStatus.Delivered,
            RecipientName = "Test Customer", RecipientPhone = "0900000000", ShippingAddressLine = "Test Street",
            ShippingWard = "Ward", ShippingDistrict = "District", ShippingProvince = "Da Nang", ShippingCountryCode = "VN",
            Subtotal = 100000m, TotalAmount = 100000m,
            Items = [new OrderItem { ProductId = p.Id, ProductName = p.Name, Quantity = 1, UnitPrice = 100000m }],
            Payments = [new Payment { Method = PaymentMethod.CashOnDelivery, Status = PaymentStatus.Paid,
                Amount = 100000m, Currency = "VND", PaidAt = DateTime.UtcNow }]
        }).ToArray();
        var orderIds = orders.Select(x => x.Id).ToArray();
        try
        {
            db.AddRange(user, category, cart);
            db.AddRange(products);
            db.AddRange(orders);
            foreach (var p in products)
            {
                db.CartItems.Add(new CartItem { CartId = cart.Id, ProductId = p.Id, Quantity = 1 });
                db.ProductImages.Add(new ProductImage { ProductId = p.Id, ImageUrl = "https://example.invalid/rose.png",
                    IsPrimary = true, SortOrder = 0 });
            }
            foreach (var o in orders)
            {
                var item = Assert.Single(o.Items);
                db.Reviews.Add(new Review { UserId = user.Id, ProductId = item.ProductId, OrderItemId = item.Id,
                    Rating = 5, Status = ReviewStatus.Published });
                db.Notifications.Add(new Notification { UserId = user.Id, OrderId = o.Id,
                    EventKind = NotificationEventKind.OrderDelivered, Type = NotificationType.Order,
                    Title = "Order delivered", Content = "Fixture only", TargetUrl = $"/orders/{o.Id:D}" });
            }
            await db.SaveChangesAsync();
            db.ChangeTracker.Clear();
            await action(new Fixture(connection, user.Id, category.Id, productIds));
        }
        finally
        {
            db.ChangeTracker.Clear();
            await db.Notifications.Where(x => x.UserId == user.Id).ExecuteDeleteAsync();
            await db.Reviews.Where(x => x.UserId == user.Id).ExecuteDeleteAsync();
            await db.Payments.Where(x => orderIds.Contains(x.OrderId)).ExecuteDeleteAsync();
            await db.OrderItems.Where(x => orderIds.Contains(x.OrderId)).ExecuteDeleteAsync();
            await db.Orders.Where(x => orderIds.Contains(x.Id)).ExecuteDeleteAsync();
            await db.CartItems.Where(x => x.CartId == cart.Id).ExecuteDeleteAsync();
            await db.Carts.Where(x => x.Id == cart.Id).ExecuteDeleteAsync();
            await db.ProductImages.Where(x => productIds.Contains(x.ProductId)).ExecuteDeleteAsync();
            await db.Products.Where(x => productIds.Contains(x.Id)).ExecuteDeleteAsync();
            await db.Categories.Where(x => x.Id == category.Id).ExecuteDeleteAsync();
            await db.Users.Where(x => x.Id == user.Id).ExecuteDeleteAsync();
        }
    }

    private sealed record Fixture(string Connection, Guid UserId, Guid CategoryId, Guid[] ProductIds);

    // A new interceptor for each measured context; fixture setup/cleanup is excluded.
    private sealed class CommandCounter : DbCommandInterceptor
    {
        public int Readers { get; private set; }
        public int OtherCommands { get; private set; }
        public void Reset() { Readers = 0; OtherCommands = 0; }
        public override InterceptionResult<DbDataReader> ReaderExecuting(DbCommand command, CommandEventData eventData,
            InterceptionResult<DbDataReader> result) { Readers++; return result; }
        public override ValueTask<InterceptionResult<DbDataReader>> ReaderExecutingAsync(DbCommand command, CommandEventData eventData,
            InterceptionResult<DbDataReader> result, CancellationToken cancellationToken = default)
        { Readers++; return ValueTask.FromResult(result); }
        public override InterceptionResult<int> NonQueryExecuting(DbCommand command, CommandEventData eventData,
            InterceptionResult<int> result) { OtherCommands++; return result; }
        public override ValueTask<InterceptionResult<int>> NonQueryExecutingAsync(DbCommand command, CommandEventData eventData,
            InterceptionResult<int> result, CancellationToken cancellationToken = default)
        { OtherCommands++; return ValueTask.FromResult(result); }
        public override InterceptionResult<object> ScalarExecuting(DbCommand command, CommandEventData eventData,
            InterceptionResult<object> result) { OtherCommands++; return result; }
        public override ValueTask<InterceptionResult<object>> ScalarExecutingAsync(DbCommand command, CommandEventData eventData,
            InterceptionResult<object> result, CancellationToken cancellationToken = default)
        { OtherCommands++; return ValueTask.FromResult(result); }
    }
}
