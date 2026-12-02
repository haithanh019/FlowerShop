using FlowerShop.Domain.Enums;

namespace FlowerShop.Application.DTOs.Notifications;

public sealed record NotificationDto(
    Guid NotificationId,
    NotificationType Type,
    string Title,
    string Content,
    string? TargetUrl,
    Guid? OrderId,
    NotificationEventKind? EventKind,
    bool IsRead,
    DateTime? ReadAtUtc,
    DateTime CreatedAtUtc);