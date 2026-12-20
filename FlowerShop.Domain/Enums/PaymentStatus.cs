namespace FlowerShop.Domain.Enums;

public enum PaymentStatus
{
    Pending = 0,
    Processing = 1,
    Paid = 2,
    Failed = 3,
    Cancelled = 4,
    Refunded = 5,
    // Money was received for an order that is cancelled; an Admin must return it.
    RefundPending = 6
}
