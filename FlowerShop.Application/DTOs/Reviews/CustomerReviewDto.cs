using FlowerShop.Domain.Enums;

namespace FlowerShop.Application.DTOs.Reviews;

// Returned only to the owner. ProductName is the purchased item snapshot.
public sealed record CustomerReviewDto(
    Guid ReviewId,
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
    DateTime CreatedAtUtc,
    DateTime? UpdatedAtUtc);
