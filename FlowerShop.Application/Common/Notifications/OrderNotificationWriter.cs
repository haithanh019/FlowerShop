using FlowerShop.Domain.Entities;
using FlowerShop.Domain.Enums;
using FlowerShop.Domain.Interfaces;

namespace FlowerShop.Application.Common.Notifications;

// Internal, stage-only writer. The calling business service owns the transaction,
// locks, validation and commit. Mails and shop notices are only queued here, in the same transaction.
internal static class OrderNotificationWriter
{
    internal static Task StageStatusAsync(IUnitOfWork unitOfWork, Order order,
        DateTime occurredAtUtc, CancellationToken cancellationToken)
        => StageAsync(unitOfWork, order, order.Status switch
        {
            OrderStatus.Pending => NotificationEventKind.OrderPlaced,
            OrderStatus.Confirmed => NotificationEventKind.OrderConfirmed,
            OrderStatus.Preparing => NotificationEventKind.OrderPreparing,
            OrderStatus.Shipping => NotificationEventKind.OrderShipping,
            OrderStatus.Delivered => NotificationEventKind.OrderDelivered,
            OrderStatus.Cancelled => NotificationEventKind.OrderCancelled,
            _ => throw new InvalidOperationException("NOTIFICATION_ORDER_STATUS_INVALID")
        }, occurredAtUtc, cancellationToken);

    internal static Task StageCodCollectedAsync(IUnitOfWork unitOfWork, Order order,
        DateTime occurredAtUtc, CancellationToken cancellationToken)
    {
        if (order.Status != OrderStatus.Shipping)
            throw new InvalidOperationException("NOTIFICATION_ORDER_STATUS_INVALID");
        return StageAsync(unitOfWork, order, NotificationEventKind.CodPaymentCollected,
            occurredAtUtc, cancellationToken);
    }

    // The caller has already decided the payment result; the order status is not changed by it.
    internal static Task StagePaymentAsync(IUnitOfWork unitOfWork, Order order,
        NotificationEventKind kind, DateTime occurredAtUtc, CancellationToken cancellationToken)
        => IsPaymentEvent(kind) && kind != NotificationEventKind.CodPaymentCollected
            ? StageAsync(unitOfWork, order, kind, occurredAtUtc, cancellationToken)
            : throw new InvalidOperationException("NOTIFICATION_EVENT_KIND_INVALID");

    private static bool IsPaymentEvent(NotificationEventKind kind)
        => kind >= NotificationEventKind.CodPaymentCollected;

    // The other events are shown on the website only.
    private static OutboxMessageKind[] MessagesFor(NotificationEventKind kind) => kind switch
    {
        NotificationEventKind.OrderPlaced => [OutboxMessageKind.OrderPlaced, OutboxMessageKind.ShopOrderPlaced],
        NotificationEventKind.PaymentReceived => [OutboxMessageKind.PaymentReceived, OutboxMessageKind.ShopPaymentReceived],
        NotificationEventKind.OrderShipping => [OutboxMessageKind.OrderShipping],
        NotificationEventKind.OrderDelivered => [OutboxMessageKind.OrderDelivered],
        NotificationEventKind.OrderCancelled => [OutboxMessageKind.OrderCancelled],
        NotificationEventKind.RefundPending => [OutboxMessageKind.ShopRefundNeeded],
        NotificationEventKind.PaymentRefunded => [OutboxMessageKind.PaymentRefunded],
        _ => []
    };

    internal static Task QueueAsync(IUnitOfWork unitOfWork, OutboxMessageKind kind, Guid subjectId,
        DateTime nowUtc, CancellationToken cancellationToken)
        => unitOfWork.GetRepository<OutboxMessage>()
            .AddAsync(OutboxMessage.Create(kind, subjectId, nowUtc), cancellationToken);

    private static async Task StageAsync(IUnitOfWork unitOfWork, Order order,
        NotificationEventKind kind, DateTime occurredAtUtc, CancellationToken cancellationToken)
    {
        cancellationToken.ThrowIfCancellationRequested();
        if (order.Id == Guid.Empty || order.UserId == Guid.Empty ||
            string.IsNullOrWhiteSpace(order.OrderCode) || occurredAtUtc.Kind != DateTimeKind.Utc)
            throw new InvalidOperationException("NOTIFICATION_ORDER_EVENT_INVALID");

        var (title, content) = kind switch
        {
            NotificationEventKind.OrderPlaced => ("Đặt hàng thành công", $"Đơn hàng {order.OrderCode} đã được tạo thành công."),
            NotificationEventKind.OrderConfirmed => ("Đơn hàng đã được xác nhận", $"Cửa hàng đã xác nhận đơn hàng {order.OrderCode}."),
            NotificationEventKind.OrderPreparing => ("Đơn hàng đang được chuẩn bị", $"Cửa hàng đang chuẩn bị đơn hàng {order.OrderCode}."),
            NotificationEventKind.OrderShipping => ("Đơn hàng đang được giao", $"Đơn hàng {order.OrderCode} đang trên đường giao đến bạn."),
            NotificationEventKind.OrderDelivered => ("Đơn hàng đã được giao", $"Đơn hàng {order.OrderCode} đã được giao thành công."),
            NotificationEventKind.OrderCancelled => ("Đơn hàng đã bị hủy", $"Đơn hàng {order.OrderCode} đã được hủy."),
            NotificationEventKind.CodPaymentCollected => ("Đã ghi nhận thanh toán COD", $"Cửa hàng đã ghi nhận thanh toán COD cho đơn hàng {order.OrderCode}."),
            NotificationEventKind.PaymentReceived => ("Đã nhận thanh toán", $"Cửa hàng đã nhận thanh toán cho đơn hàng {order.OrderCode}."),
            NotificationEventKind.PaymentFailed => ("Thanh toán chưa hoàn tất", $"Đơn hàng {order.OrderCode} chưa được thanh toán đúng hạn."),
            NotificationEventKind.RefundPending => ("Đang chờ hoàn tiền", $"Cửa hàng sẽ hoàn lại số tiền bạn đã trả cho đơn hàng {order.OrderCode}."),
            NotificationEventKind.PaymentRefunded => ("Đã hoàn tiền", $"Cửa hàng đã hoàn tiền cho đơn hàng {order.OrderCode}."),
            _ => throw new InvalidOperationException("NOTIFICATION_EVENT_KIND_INVALID")
        };
        // SQL datetime2(3) stores UTC values without their DateTime.Kind.
        var ticks = Math.Max(occurredAtUtc.Ticks, order.CreatedAt.Ticks);
        var createdAt = new DateTime(ticks - ticks % TimeSpan.TicksPerMillisecond, DateTimeKind.Utc);
        foreach (var message in MessagesFor(kind))
            await QueueAsync(unitOfWork, message, order.Id, createdAt, cancellationToken);
        await unitOfWork.GetRepository<Notification>().AddAsync(new Notification
        {
            UserId = order.UserId,
            OrderId = order.Id,
            Type = IsPaymentEvent(kind)
                ? NotificationType.Payment : NotificationType.Order,
            EventKind = kind,
            Title = title,
            Content = content,
            TargetUrl = $"/orders/{order.Id:D}",
            CreatedAt = createdAt
        }, cancellationToken);
    }
}
