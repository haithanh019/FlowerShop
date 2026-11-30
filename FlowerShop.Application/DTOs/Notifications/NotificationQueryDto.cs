using System.ComponentModel.DataAnnotations;
using FlowerShop.Domain.Enums;

namespace FlowerShop.Application.DTOs.Notifications;

public sealed class NotificationQueryDto
    : IValidatableObject
{
    public const int DefaultPage = 1;
    public const int DefaultPageSize = 10;
    public const int MaxPageSize = 50;

    public bool? IsRead { get; set; }

    public NotificationType? Type { get; set; }

    public int Page { get; set; } = DefaultPage;

    public int PageSize { get; set; } = DefaultPageSize;

    public IEnumerable<ValidationResult> Validate(
        ValidationContext validationContext)
    {
        if (Page < 1)
        {
            yield return new ValidationResult(
                "INVALID_PAGE",
                [nameof(Page)]);
        }

        if (PageSize < 1 || PageSize > MaxPageSize)
        {
            yield return new ValidationResult(
                "INVALID_PAGE_SIZE",
                [nameof(PageSize)]);
        }

        if (Type.HasValue &&
            Type.Value is not (
                NotificationType.Order
                or NotificationType.Payment
                or NotificationType.Promotion
                or NotificationType.System))
        {
            yield return new ValidationResult(
                "INVALID_NOTIFICATION_TYPE",
                [nameof(Type)]);
        }

        if (Page >= 1 &&
            PageSize >= 1 &&
            PageSize <= MaxPageSize)
        {
            var offset = ((long)Page - 1) * PageSize;

            if (offset > int.MaxValue)
            {
                yield return new ValidationResult(
                    "PAGINATION_OFFSET_TOO_LARGE",
                    [nameof(Page), nameof(PageSize)]);
            }
        }
    }
}