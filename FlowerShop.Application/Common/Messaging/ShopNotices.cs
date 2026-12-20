using FlowerShop.Domain.Entities;
using FlowerShop.Domain.Enums;

namespace FlowerShop.Application.Common.Messaging;

// Never put names, phone numbers or addresses here: the text leaves the shop's own systems.
internal static class ShopNotices
{
    // Uses the order as it is now, with its payment loaded.
    internal static string ForOrder(OutboxMessageKind kind, Order order, ShopSite site)
    {
        var payment = order.Payments.Single();
        var title = kind switch
        {
            OutboxMessageKind.ShopOrderPlaced => "🌸 Đơn hàng mới",
            OutboxMessageKind.ShopPaymentReceived => "💰 Đã nhận tiền",
            OutboxMessageKind.ShopOrderCancelled => "❌ Khách đã hủy đơn",
            OutboxMessageKind.ShopRefundNeeded => payment.Status == PaymentStatus.RefundPending
                ? "↩️ Cần hoàn tiền" : "⚠️ Tiền nhận không khớp, cần kiểm tra",
            _ => throw new ArgumentOutOfRangeException(nameof(kind))
        };
        return string.Join('\n', title, order.OrderCode,
            $"Tổng tiền: {MailTemplate.Money(order.TotalAmount)}",
            $"Trạng thái: {StatusOf(order.Status)}\nThanh toán: {StatusOf(payment)}",
            site.LinkTo($"/admin/orders/{order.Id:D}"));
    }

    internal static string ForLowStock(Product product, ShopSite site) => string.Join('\n',
        "📦 Sắp hết hàng", product.Name, $"Còn lại: {product.StockQuantity}",
        site.LinkTo($"/admin/products/{product.Id:D}"));

    // The words of the admin pages.
    private static string StatusOf(OrderStatus status) => status switch
    {
        OrderStatus.Pending => "Chờ xác nhận",
        OrderStatus.Confirmed => "Đã xác nhận",
        OrderStatus.Preparing => "Đang chuẩn bị",
        OrderStatus.Shipping => "Đang giao hàng",
        OrderStatus.Delivered => "Đã giao hàng",
        OrderStatus.Cancelled => "Đã hủy",
        _ => status.ToString()
    };

    private static string StatusOf(Payment payment) => payment.Status switch
    {
        PaymentStatus.Pending => payment.Method == PaymentMethod.CashOnDelivery ? "Thu tiền khi giao" : "Chờ thanh toán",
        PaymentStatus.Paid => "Đã thanh toán",
        PaymentStatus.RefundPending => "Đang chờ hoàn tiền",
        PaymentStatus.Refunded => "Đã hoàn tiền",
        PaymentStatus.Cancelled => "Đã hủy thanh toán",
        _ => payment.Status.ToString()
    };
}
