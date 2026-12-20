using FlowerShop.Domain.Enums;

namespace FlowerShop.Domain.Policies;

public static class PaymentLifecyclePolicy
{
    // payOS transfers are the only online method offered.
    public static bool IsOnline(PaymentMethod method)
        => method == PaymentMethod.BankTransfer;

    public static bool IsSupported(PaymentMethod method)
        => method == PaymentMethod.CashOnDelivery || IsOnline(method);

    // Before delivery COD is still unpaid, but an online order must be paid already.
    public static bool CanPrepareOrder(
        PaymentMethod paymentMethod,
        PaymentStatus paymentStatus,
        DateTime? paidAtUtc)
    {
        return IsOnline(paymentMethod)
            ? paymentStatus == PaymentStatus.Paid && paidAtUtc.HasValue
            : paymentStatus == PaymentStatus.Pending && paidAtUtc is null;
    }

    // COD collection can be confirmed only while
    // the order is shipping and payment is pending.
    public static bool CanConfirmCollection(
        OrderStatus orderStatus,
        PaymentMethod paymentMethod,
        PaymentStatus paymentStatus,
        DateTime? paidAtUtc)
    {
        return orderStatus == OrderStatus.Shipping &&
               paymentMethod == PaymentMethod.CashOnDelivery &&
               paymentStatus == PaymentStatus.Pending &&
               paidAtUtc is null;
    }

    // Delivery completion requires the money, whatever the method.
    public static bool CanMarkDelivered(
        OrderStatus orderStatus,
        PaymentMethod paymentMethod,
        PaymentStatus paymentStatus,
        DateTime? paidAtUtc)
    {
        return orderStatus == OrderStatus.Shipping &&
               IsSupported(paymentMethod) &&
               paymentStatus == PaymentStatus.Paid &&
               paidAtUtc.HasValue;
    }
}
