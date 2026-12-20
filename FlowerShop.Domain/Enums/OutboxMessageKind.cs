namespace FlowerShop.Domain.Enums;

// Mails about an order.
public enum OutboxMessageKind
{
    OrderPlaced = 1,
    PaymentReceived = 2,
    OrderShipping = 3,
    OrderDelivered = 4,
    OrderCancelled = 5,
    PaymentRefunded = 6
}
