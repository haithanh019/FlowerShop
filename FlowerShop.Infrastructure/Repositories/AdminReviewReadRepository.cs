using FlowerShop.Domain.Entities;
using FlowerShop.Domain.Enums;
using FlowerShop.Domain.Interfaces.Repositories;
using FlowerShop.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace FlowerShop.Infrastructure.Repositories;

public sealed class AdminReviewReadRepository(FlowerShopDbContext db) : IAdminReviewReadRepository
{
    public async Task<(IReadOnlyList<Review> Rows, int TotalCount)> GetPageAsync(Guid? productId,
        Guid? userId, ReviewStatus? status, int? rating, int page, int pageSize,
        CancellationToken cancellationToken = default)
    {
        ArgumentOutOfRangeException.ThrowIfNegativeOrZero(page);
        ArgumentOutOfRangeException.ThrowIfNegativeOrZero(pageSize);
        ArgumentOutOfRangeException.ThrowIfGreaterThan(pageSize, 50);
        var skip = checked((page - 1) * pageSize);
        // Include all statuses and inactive products, but never map an inconsistent purchase link.
        // Corrupt links must be investigated separately through integrity audits.
        var query = db.Reviews.AsNoTracking().Where(x =>
            x.OrderItem.ProductId == x.ProductId && x.OrderItem.Order.UserId == x.UserId);
        if (productId.HasValue) query = query.Where(x => x.ProductId == productId.Value);
        if (userId.HasValue) query = query.Where(x => x.UserId == userId.Value);
        if (status.HasValue) query = query.Where(x => x.Status == status.Value);
        if (rating.HasValue) query = query.Where(x => x.Rating == rating.Value);
        var total = await query.CountAsync(cancellationToken);
        var rows = await query.OrderByDescending(x => x.CreatedAt).ThenByDescending(x => x.Id)
            .Skip(skip).Take(pageSize).Include(x => x.OrderItem).ThenInclude(x => x.Order)
            .Include(x => x.Product).ToListAsync(cancellationToken);
        return (rows, total);
    }
}
