using FlowerShop.Domain.Enums;

namespace FlowerShop.Application.DTOs.Reviews;

// Admin-only projection. ProductName is the purchased item snapshot.
public sealed record AdminReviewDto(
    Guid ReviewId,
    Guid UserId,
    Guid OrderItemId,
    Guid OrderId,
    string OrderCode,
    Guid ProductId,
    string ProductName,
    bool IsProductActive,
    int Rating,
    string? Comment,
    ReviewStatus Status,
    string? ModerationReason,
    Guid? ModeratedByUserId,
    DateTime? ModeratedAtUtc,
    DateTime CreatedAtUtc,
    DateTime? UpdatedAtUtc);
