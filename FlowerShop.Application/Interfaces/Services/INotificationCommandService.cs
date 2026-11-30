using FlowerShop.Application.DTOs.Notifications;

namespace FlowerShop.Application.Interfaces.Services;

public interface INotificationCommandService
{
    Task<NotificationDto> MarkAsReadAsync(Guid userId, Guid notificationId,
        CancellationToken cancellationToken = default);

    Task<MarkAllNotificationsReadResultDto> MarkAllAsReadAsync(Guid userId,
        CancellationToken cancellationToken = default);
}
