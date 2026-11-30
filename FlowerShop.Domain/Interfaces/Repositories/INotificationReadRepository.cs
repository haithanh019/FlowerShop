using FlowerShop.Domain.Entities;
using FlowerShop.Domain.Enums;

namespace FlowerShop.Domain.Interfaces.Repositories;

public interface INotificationReadRepository
{
    Task<(IReadOnlyList<Notification> Rows, int TotalCount)> GetCustomerPageAsync(
        Guid userId, bool? isRead, NotificationType? type, int page, int pageSize,
        CancellationToken cancellationToken = default);

    Task<int> GetUnreadCountAsync(Guid userId,
        CancellationToken cancellationToken = default);
}
