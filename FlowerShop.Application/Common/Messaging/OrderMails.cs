using FlowerShop.Domain.Entities;
using FlowerShop.Domain.Enums;
using FlowerShop.Domain.Interfaces;

namespace FlowerShop.Application.Common.Messaging;

internal static class OrderMails
{
    // Uses the order as it is now, with its user, items and payment loaded.
    internal static EmailMessage Create(OutboxMessageKind kind, Order order, ShopSite site)
    {
        var payment = order.Payments.Single();
        var canPay = order.Status == OrderStatus.Pending && payment is { Status: PaymentStatus.Pending, ExpiresAt: not null };
        var (title, text) = kind switch
        {
            OutboxMessageKind.OrderPlaced => ("Đã nhận đơn hàng", canPay
                ? $"Đơn hàng của bạn đang chờ thanh toán. Vui lòng chuyển khoản trước {MailTemplate.Time(payment.ExpiresAt!.Value)}, sau thời gian này đơn sẽ tự hủy."
                : "Cửa hàng đã nhận đơn hàng của bạn và sẽ sớm xác nhận."),
            OutboxMessageKind.PaymentReceived => ("Đã nhận thanh toán", "Cửa hàng đã nhận được tiền và sẽ bắt đầu chuẩn bị đơn hàng."),
            OutboxMessageKind.OrderShipping => ("Đơn hàng đang được giao", payment.Status == PaymentStatus.Pending
                ? $"Đơn hàng đang trên đường đến người nhận. Vui lòng chuẩn bị {MailTemplate.Money(order.TotalAmount)} tiền mặt."
                : "Đơn hàng đang trên đường đến người nhận."),
            OutboxMessageKind.OrderDelivered => ("Đơn hàng đã được giao", "Cảm ơn bạn đã mua hàng. Bạn có thể đánh giá sản phẩm trong trang đơn hàng."),
            OutboxMessageKind.OrderCancelled => ("Đơn hàng đã được hủy", payment.Status == PaymentStatus.RefundPending
                ? "Đơn hàng đã được hủy. Cửa hàng sẽ hoàn lại số tiền bạn đã thanh toán."
                : "Đơn hàng đã được hủy. Nếu vẫn muốn mua, bạn có thể đặt đơn mới."),
            OutboxMessageKind.PaymentRefunded => ("Đã hoàn tiền", $"Cửa hàng đã hoàn tiền cho đơn hàng này. Mã giao dịch: {payment.RefundReference}."),
            _ => throw new ArgumentOutOfRangeException(nameof(kind))
        };

        var rows = order.Items.OrderBy(x => x.ProductName)
            .Select(x => ($"{x.ProductName} × {x.Quantity}", MailTemplate.Money(x.LineTotal)))
            .Append(("Phí giao hàng", MailTemplate.Money(order.ShippingFee))).ToList();
        if (order.DiscountAmount > 0m) rows.Add(("Giảm giá", "-" + MailTemplate.Money(order.DiscountAmount)));
        rows.Add(("Tổng thanh toán", MailTemplate.Money(order.TotalAmount)));

        return MailTemplate.Create(order.User.Email, order.User.FullName, $"{title} {order.OrderCode}", [text], rows,
            canPay ? "Xem và thanh toán đơn hàng" : "Xem đơn hàng", site.LinkTo($"/orders/{order.Id:D}"));
    }
}
