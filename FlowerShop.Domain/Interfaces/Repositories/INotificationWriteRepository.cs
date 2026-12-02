using FlowerShop.Domain.Entities;

namespace FlowerShop.Domain.Interfaces.Repositories;

public interface INotificationWriteRepository
{
    // Returns null for missing or invisible rows, including foreign ownership.
    // An already-read row is returned unchanged.
    Task<Notification?> MarkAsReadAsync(Guid userId, Guid notificationId, DateTime nowUtc,
        CancellationToken cancellationToken = default);

    // Returns the number of visible unread rows changed by this statement.
    Task<int> MarkAllAsReadAsync(Guid userId, DateTime nowUtc,
        CancellationToken cancellationToken = default);
}
