using FlowerShop.Domain.Entities;
using FlowerShop.Domain.Interfaces.Repositories;
using FlowerShop.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace FlowerShop.Infrastructure.Repositories;

public sealed class NotificationWriteRepository(FlowerShopDbContext db)
    : INotificationWriteRepository
{
    public async Task<Notification?> MarkAsReadAsync(Guid userId, Guid notificationId,
        DateTime nowUtc, CancellationToken cancellationToken = default)
    {
        ValidateUserId(userId);
        if (notificationId == Guid.Empty)
            throw new ArgumentException("NOTIFICATION_ID_REQUIRED", nameof(notificationId));
        nowUtc = NormalizeUtc(nowUtc);

        var target = db.ForCustomer(userId).Where(x => x.Id == notificationId);
        await UpdateUnreadAsync(target, nowUtc, cancellationToken);

        // No tracked entity or read-before-write. A concurrent winner is returned
        // without overwriting its first read timestamp. Missing and foreign are identical.
        return await target.AsNoTracking().SingleOrDefaultAsync(cancellationToken);
    }

    public async Task<int> MarkAllAsReadAsync(Guid userId, DateTime nowUtc,
        CancellationToken cancellationToken = default)
    {
        ValidateUserId(userId);
        nowUtc = NormalizeUtc(nowUtc);
        return await UpdateUnreadAsync(db.ForCustomer(userId), nowUtc, cancellationToken);
    }

    private static Task<int> UpdateUnreadAsync(IQueryable<Notification> query, DateTime nowUtc,
        CancellationToken cancellationToken)
        => DeadlockRetry.RunAsync(() => query.Where(x => x.ReadAt == null).ExecuteUpdateAsync(setters => setters
            .SetProperty(x => x.ReadAt, x => (DateTime?)(x.CreatedAt > nowUtc ? x.CreatedAt : nowUtc))
            .SetProperty(x => x.UpdatedAt, x =>
                x.UpdatedAt.HasValue && x.UpdatedAt.Value > (x.CreatedAt > nowUtc ? x.CreatedAt : nowUtc)
                    ? x.UpdatedAt : (DateTime?)(x.CreatedAt > nowUtc ? x.CreatedAt : nowUtc)),
            cancellationToken));

    private static void ValidateUserId(Guid userId)
    {
        if (userId == Guid.Empty)
            throw new ArgumentException("USER_ID_REQUIRED", nameof(userId));
    }

    private static DateTime NormalizeUtc(DateTime value)
    {
        if (value.Kind != DateTimeKind.Utc)
            throw new ArgumentException("UTC_TIMESTAMP_REQUIRED", nameof(value));
        // Match datetime2(3), avoiding rounding into a later millisecond.
        return value.AddTicks(-(value.Ticks % TimeSpan.TicksPerMillisecond));
    }
}
