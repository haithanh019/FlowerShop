namespace FlowerShop.Domain.Enums;

// 1 to 6 are mails about an order, 7 and 8 about an account.
public enum OutboxMessageKind
{
    OrderPlaced = 1,
    PaymentReceived = 2,
    OrderShipping = 3,
    OrderDelivered = 4,
    OrderCancelled = 5,
    PaymentRefunded = 6,
    PasswordReset = 7,
    EmailVerification = 8
}
