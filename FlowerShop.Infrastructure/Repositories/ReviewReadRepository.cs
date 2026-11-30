using FlowerShop.Domain.Entities;
using FlowerShop.Domain.Enums;
using FlowerShop.Domain.Interfaces.Repositories;
using FlowerShop.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace FlowerShop.Infrastructure.Repositories;

public sealed class ReviewReadRepository(FlowerShopDbContext db) : IReviewReadRepository
{
    // Reuse this visibility predicate for the product rating aggregation in step 5.11.7.
    // Historical financial anomalies belong to integrity audits; creation checks payment.
    private IQueryable<Review> PublishedForProduct(Guid productId) => db.Reviews.AsNoTracking()
        .Where(x => x.ProductId == productId && x.Product.IsActive &&
            x.Status == ReviewStatus.Published &&
            x.OrderItem.ProductId == x.ProductId && x.OrderItem.Order.UserId == x.UserId);

    public async Task<(IReadOnlyList<Review> Rows, int TotalCount)> GetPublicPageAsync(
        Guid productId, int? rating, int page, int pageSize, CancellationToken cancellationToken = default)
    {
        var skip = GetSkip(page, pageSize);
        var query = PublishedForProduct(productId);
        if (rating.HasValue) query = query.Where(x => x.Rating == rating.Value);
        var total = await query.CountAsync(cancellationToken);
        var rows = await query.OrderByDescending(x => x.CreatedAt).ThenByDescending(x => x.Id)
            .Skip(skip).Take(pageSize).ToListAsync(cancellationToken);
        return (rows, total);
    }

    public async Task<(IReadOnlyList<Review> Rows, int TotalCount)> GetCustomerPageAsync(
        Guid userId, ReviewStatus? status, int page, int pageSize, CancellationToken cancellationToken = default)
    {
        var skip = GetSkip(page, pageSize);
        var query = db.Reviews.AsNoTracking().Where(x => x.UserId == userId &&
            x.OrderItem.Order.UserId == userId && x.OrderItem.ProductId == x.ProductId);
        if (status.HasValue) query = query.Where(x => x.Status == status.Value);
        var total = await query.CountAsync(cancellationToken);
        var rows = await query.OrderByDescending(x => x.CreatedAt).ThenByDescending(x => x.Id)
            .Skip(skip).Take(pageSize)
            .Include(x => x.OrderItem).ThenInclude(x => x.Order)
            .Include(x => x.Product).ToListAsync(cancellationToken);
        return (rows, total);
    }

    public async Task<(IReadOnlyList<OrderItem> Rows, int TotalCount)> GetEligiblePageAsync(
        Guid userId, int page, int pageSize, CancellationToken cancellationToken = default)
    {
        var skip = GetSkip(page, pageSize);
        // Delivered is terminal. The SQL predicate mirrors the command's financial checks.
        // UX_OrderItems_OrderId_ProductId enforces unique products within each order.
        // Binary collation matches the command's ordinal VND comparison (varchar(3)).
        // A review in ANY state (including Deleted) permanently consumes this item.
        var query = db.OrderItems.AsNoTracking().Where(x =>
            x.Order.UserId == userId && x.Order.Status == OrderStatus.Delivered &&
            x.Review == null && x.Order.TotalAmount > 0m && x.Order.Subtotal > 0m &&
            x.Order.Payments.Count == 1 &&
            x.Order.Payments.Any(p => p.Method == PaymentMethod.CashOnDelivery &&
                p.Status == PaymentStatus.Paid && p.PaidAt != null &&
                EF.Functions.Collate(p.Currency, "Latin1_General_100_BIN2") == "VND" &&
                p.Amount == x.Order.TotalAmount) &&
            !x.Order.Items.Any(i => i.ProductId == Guid.Empty || i.Quantity <= 0 || i.UnitPrice <= 0m) &&
            x.Order.Items.Sum(i => (decimal?)(i.UnitPrice * i.Quantity)) == x.Order.Subtotal);
        var total = await query.CountAsync(cancellationToken);
        var rows = await query.OrderByDescending(x => x.Order.CreatedAt).ThenByDescending(x => x.Id)
            .Skip(skip).Take(pageSize).Include(x => x.Order).Include(x => x.Product)
            .ToListAsync(cancellationToken);
        return (rows, total);
    }

    private static int GetSkip(int page, int pageSize)
    {
        ArgumentOutOfRangeException.ThrowIfNegativeOrZero(page);
        ArgumentOutOfRangeException.ThrowIfNegativeOrZero(pageSize);
        ArgumentOutOfRangeException.ThrowIfGreaterThan(pageSize, 50);
        return checked((page - 1) * pageSize);
    }
}
