using FlowerShop.Domain.Entities;
using FlowerShop.Domain.Enums;
using FlowerShop.Domain.Interfaces.Repositories;
using FlowerShop.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace FlowerShop.Infrastructure.Repositories;

public sealed class NotificationReadRepository(FlowerShopDbContext db)
    : INotificationReadRepository
{
    public async Task<(IReadOnlyList<Notification> Rows, int TotalCount)> GetCustomerPageAsync(
        Guid userId, bool? isRead, NotificationType? type, int page, int pageSize,
        CancellationToken cancellationToken = default)
    {
        ValidateUserId(userId);
        ArgumentOutOfRangeException.ThrowIfNegativeOrZero(page);
        ArgumentOutOfRangeException.ThrowIfNegativeOrZero(pageSize);
        ArgumentOutOfRangeException.ThrowIfGreaterThan(pageSize, 50);
        var offset = ((long)page - 1) * pageSize;
        if (offset > int.MaxValue)
            throw new ArgumentOutOfRangeException(nameof(page));
        if (type.HasValue && type.Value is not (NotificationType.Order
            or NotificationType.Payment or NotificationType.Promotion or NotificationType.System))
            throw new ArgumentOutOfRangeException(nameof(type));

        var query = ForCustomer(userId);
        if (isRead.HasValue)
            query = isRead.Value ? query.Where(x => x.ReadAt != null)
                                 : query.Where(x => x.ReadAt == null);
        if (type.HasValue)
            query = query.Where(x => x.Type == type.Value);

        var total = await query.CountAsync(cancellationToken);
        var rows = await query.OrderByDescending(x => x.CreatedAt)
            .ThenByDescending(x => x.Id)
            .Skip((int)offset).Take(pageSize).ToListAsync(cancellationToken);
        return (rows, total);
    }

    public Task<int> GetUnreadCountAsync(Guid userId,
        CancellationToken cancellationToken = default)
    {
        ValidateUserId(userId);
        return ForCustomer(userId).CountAsync(x => x.ReadAt == null, cancellationToken);
    }

    // Defense in depth: hide malformed linked rows if the order belongs to someone else.
    // Both page and unread count use the same visibility predicate.
    private IQueryable<Notification> ForCustomer(Guid userId) => db.Notifications
        .AsNoTracking().Where(x => x.UserId == userId &&
            (x.OrderId == null || (x.Order != null && x.Order.UserId == userId)));

    private static void ValidateUserId(Guid userId)
    {
        if (userId == Guid.Empty)
            throw new ArgumentException("USER_ID_REQUIRED", nameof(userId));
    }
}
