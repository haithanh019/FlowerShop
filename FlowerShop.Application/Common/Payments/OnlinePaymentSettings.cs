namespace FlowerShop.Application.Common.Payments;

// HoldTime: how long an unpaid online order keeps its stock and voucher use.
public sealed record OnlinePaymentSettings(bool Enabled, TimeSpan HoldTime)
{
    public static readonly TimeSpan DefaultHoldTime = TimeSpan.FromMinutes(15);
}
