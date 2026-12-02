using FlowerShop.Application.DTOs.Notifications;
using FlowerShop.Domain.Entities;

namespace FlowerShop.Application.Mappings;

public static class NotificationMapper
{
    public static NotificationDto ToDto(Notification notification)
    {
        ArgumentNullException.ThrowIfNull(notification);
        return new NotificationDto(
            notification.Id, notification.Type, notification.Title, notification.Content,
            SafeTarget(notification.TargetUrl, notification.OrderId),
            notification.OrderId, notification.EventKind, notification.ReadAt.HasValue,
            notification.ReadAt is { } readAt ? ToUtc(readAt) : null,
            ToUtc(notification.CreatedAt));
    }

    // SQL Server datetime2 does not preserve DateTime.Kind; stored timestamps are UTC.
    private static DateTime ToUtc(DateTime value) => DateTime.SpecifyKind(value, DateTimeKind.Utc);

    private static string? SafeTarget(string? target, Guid? orderId)
    {
        if (string.IsNullOrEmpty(target) || target.Length > 2048)
            return null;

        // Linked rows may navigate only to their own canonical order route.
        // FE route is provisional; revise here and in the writer together if it changes.
        if (orderId.HasValue)
        {
            var expected = $"/orders/{orderId.Value:D}";
            return string.Equals(target, expected, StringComparison.OrdinalIgnoreCase)
                ? expected : null;
        }

        // Legacy links: conservative root-relative ASCII paths only. No percent escapes,
        // query/fragment, backslash, whitespace, empty or dot segments, or external URI.
        if (target[0] != '/') return null;
        if (target == "/") return target;
        foreach (var segment in target[1..].Split('/'))
        {
            if (segment.Length == 0 || segment.Any(c =>
                !char.IsAsciiLetterOrDigit(c) && c != '-' && c != '_'))
                return null;
        }
        return target;
    }
}
