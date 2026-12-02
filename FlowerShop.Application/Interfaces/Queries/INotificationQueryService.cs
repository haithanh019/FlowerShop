using FlowerShop.Application.DTOs.Notifications;

namespace FlowerShop.Application.Interfaces.Queries;

public interface INotificationQueryService
{
    Task<NotificationPageDto> GetMyPageAsync(Guid userId, NotificationQueryDto query,
        CancellationToken cancellationToken = default);

    Task<UnreadNotificationCountDto> GetUnreadCountAsync(Guid userId,
        CancellationToken cancellationToken = default);
}
