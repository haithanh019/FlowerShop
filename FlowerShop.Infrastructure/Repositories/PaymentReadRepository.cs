using FlowerShop.Domain.Entities;
using FlowerShop.Domain.Enums;
using FlowerShop.Domain.Interfaces.Repositories;
using FlowerShop.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace FlowerShop.Infrastructure.Repositories;

public sealed class PaymentReadRepository(FlowerShopDbContext db) : IPaymentReadRepository
{
    public async Task<IReadOnlyList<PaymentAttempt>> GetLinksToCloseAsync(
        DateTime dueBeforeUtc, CancellationToken cancellationToken = default)
        => await db.PaymentAttempts.AsNoTracking()
            .Include(x => x.Payment)
            .Where(x => x.Status == PaymentAttemptStatus.Open && x.CreatedAt <= dueBeforeUtc &&
                (x.Payment.Status != PaymentStatus.Pending || x.Payment.ExpiresAt <= dueBeforeUtc))
            .OrderBy(x => x.CreatedAt)
            .ToListAsync(cancellationToken);

    public async Task<IReadOnlyList<Payment>> GetExpiredAsync(
        DateTime dueBeforeUtc, CancellationToken cancellationToken = default)
        => await db.Payments.AsNoTracking()
            .Where(x => x.Status == PaymentStatus.Pending && x.ExpiresAt <= dueBeforeUtc &&
                x.Order.Status == OrderStatus.Pending)
            .OrderBy(x => x.ExpiresAt)
            .ToListAsync(cancellationToken);
}
