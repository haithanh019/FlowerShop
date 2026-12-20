namespace FlowerShop.Domain.Enums;

public enum NotificationEventKind
{
    OrderPlaced = 1,
    OrderConfirmed = 2,
    OrderPreparing = 3,
    OrderShipping = 4,
    OrderDelivered = 5,
    OrderCancelled = 6,
    CodPaymentCollected = 7,
    PaymentReceived = 8,
    PaymentFailed = 9,
    RefundPending = 10,
    PaymentRefunded = 11
}