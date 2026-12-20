using FlowerShop.Domain.Enums;

namespace FlowerShop.Application.Common.Payments;

// HoldTime: how long an unpaid online order keeps its stock and voucher use.
public sealed record OnlinePaymentSettings(bool Enabled, TimeSpan HoldTime)
{
    public static readonly TimeSpan DefaultHoldTime = TimeSpan.FromMinutes(15);

    // Bank transfers have no amounts below 1 VND.
    public IReadOnlyList<PaymentMethod> MethodsFor(decimal total)
        => Enabled && decimal.IsInteger(total)
            ? [PaymentMethod.CashOnDelivery, PaymentMethod.BankTransfer]
            : [PaymentMethod.CashOnDelivery];
}
