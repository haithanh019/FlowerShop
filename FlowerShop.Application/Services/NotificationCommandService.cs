using System.ComponentModel.DataAnnotations;
using FlowerShop.Application.Common.Exceptions;
using FlowerShop.Application.DTOs.Notifications;
using FlowerShop.Application.Interfaces.Services;
using FlowerShop.Application.Mappings;
using FlowerShop.Domain.Enums;
using FlowerShop.Domain.Interfaces.Repositories;

namespace FlowerShop.Application.Services;

public sealed class NotificationCommandService(
    INotificationWriteRepository notifications,
    IUserAccessService userAccessService,
    TimeProvider timeProvider) : INotificationCommandService
{
    public async Task<NotificationDto> MarkAsReadAsync(Guid userId, Guid notificationId,
        CancellationToken cancellationToken = default)
    {
        await EnsureCustomerAsync(userId, cancellationToken);
        if (notificationId == Guid.Empty)
            throw new ValidationException("NOTIFICATION_ID_REQUIRED");

        var row = await notifications.MarkAsReadAsync(userId, notificationId,
            timeProvider.GetUtcNow().UtcDateTime, cancellationToken)
            ?? throw new BusinessException(BusinessErrorType.NotFound, "NOTIFICATION_NOT_FOUND");

        return NotificationMapper.ToDto(row);
    }

    public async Task<MarkAllNotificationsReadResultDto> MarkAllAsReadAsync(Guid userId,
        CancellationToken cancellationToken = default)
    {
        await EnsureCustomerAsync(userId, cancellationToken);
        var marked = await notifications.MarkAllAsReadAsync(userId,
            timeProvider.GetUtcNow().UtcDateTime, cancellationToken);
        return new MarkAllNotificationsReadResultDto(marked);
    }

    private async Task EnsureCustomerAsync(Guid userId, CancellationToken cancellationToken)
    {
        if (userId == Guid.Empty) throw new ValidationException("USER_ID_REQUIRED");
        if (!await userAccessService.IsActiveWithRoleAsync(userId, nameof(UserRole.Customer), cancellationToken))
            throw new BusinessException(BusinessErrorType.Unauthorized, "CUSTOMER_ACCESS_REQUIRED");
    }
}
