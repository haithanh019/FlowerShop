using FlowerShop.Domain.Common;
using FlowerShop.Domain.Enums;

namespace FlowerShop.Domain.Entities;

// One payment link at the gateway. A payment can need several, for example after the customer
// cancels a link and tries again. The payment itself decides whether the order is paid.
public class PaymentAttempt : BaseEntity
{
    public Guid PaymentId { get; set; }

    // The order number at the gateway: a positive integer that is unique for the shop's account.
    public long Reference { get; set; }
    public PaymentAttemptStatus Status { get; set; } = PaymentAttemptStatus.Open;

    public decimal Amount { get; set; }
    public string? CheckoutUrl { get; set; }

    // What the gateway reported, also when the amount is not the expected one.
    public decimal? ReceivedAmount { get; set; }
    public string? TransactionReference { get; set; }
    public DateTime? CompletedAt { get; set; }

    public Payment Payment { get; set; } = null!;
}
