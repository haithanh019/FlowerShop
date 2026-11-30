using System.ComponentModel.DataAnnotations;
using FlowerShop.Application.Common.Exceptions;
using FlowerShop.Application.DTOs.Notifications;
using FlowerShop.Application.Interfaces.Queries;
using FlowerShop.Application.Interfaces.Services;
using FlowerShop.Application.Mappings;
using FlowerShop.Domain.Enums;
using FlowerShop.Domain.Interfaces.Repositories;

namespace FlowerShop.Application.Queries;

public sealed class NotificationQueryService(
    INotificationReadRepository notifications,
    IUserAccessService userAccessService) : INotificationQueryService
{
    public async Task<NotificationPageDto> GetMyPageAsync(Guid userId, NotificationQueryDto query,
        CancellationToken cancellationToken = default)
    {
        await EnsureCustomerAsync(userId, cancellationToken);
        ArgumentNullException.ThrowIfNull(query);

        // Reuse 5.12.2 validation, including offset overflow, for non-HTTP callers.
        // Copy inputs so the validated values are the same values sent to the repository.
        var filter = new NotificationQueryDto
        {
            IsRead = query.IsRead, Type = query.Type,
            Page = query.Page, PageSize = query.PageSize
        };
        var errors = new List<ValidationResult>();
        if (!Validator.TryValidateObject(filter, new ValidationContext(filter), errors, true))
            throw new ValidationException(errors[0].ErrorMessage ?? "INVALID_NOTIFICATION_QUERY");

        var (rows, total) = await notifications.GetCustomerPageAsync(userId, filter.IsRead,
            filter.Type, filter.Page, filter.PageSize, cancellationToken);
        var items = rows.Select(NotificationMapper.ToDto).ToArray();
        var totalPages = total == 0 ? 0 : 1 + (total - 1) / filter.PageSize;
        return new NotificationPageDto(items, filter.Page, filter.PageSize, total, totalPages);
    }

    public async Task<UnreadNotificationCountDto> GetUnreadCountAsync(Guid userId,
        CancellationToken cancellationToken = default)
    {
        await EnsureCustomerAsync(userId, cancellationToken);
        return new UnreadNotificationCountDto(
            await notifications.GetUnreadCountAsync(userId, cancellationToken));
    }

    private async Task EnsureCustomerAsync(Guid userId, CancellationToken cancellationToken)
    {
        if (userId == Guid.Empty) throw new ValidationException("USER_ID_REQUIRED");
        if (!await userAccessService.IsActiveWithRoleAsync(userId, nameof(UserRole.Customer), cancellationToken))
            throw new BusinessException(BusinessErrorType.Unauthorized, "CUSTOMER_ACCESS_REQUIRED");
    }
}
