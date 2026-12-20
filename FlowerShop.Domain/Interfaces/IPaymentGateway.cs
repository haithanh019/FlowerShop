namespace FlowerShop.Domain.Interfaces;

public enum GatewayLinkStatus
{
    Open,
    Paid,
    Closed
}

// AmountPaid is the sum of all transfers; TransactionReference is the latest one.
public sealed record GatewayLinkState(
    GatewayLinkStatus Status,
    decimal AmountPaid,
    string? TransactionReference);

// Every method can throw PaymentGatewayException. Never call it inside a database transaction.
public interface IPaymentGateway
{
    // Returns the page where the customer pays.
    Task<string> CreateLinkAsync(
        long reference,
        Guid orderId,
        decimal amount,
        DateTime expiresAtUtc,
        CancellationToken cancellationToken = default);

    // Null when the gateway does not know the reference.
    Task<GatewayLinkState?> GetStateAsync(
        long reference,
        CancellationToken cancellationToken = default);

    Task CancelLinkAsync(
        long reference,
        CancellationToken cancellationToken = default);

    // Null when the message was not signed by the gateway.
    Task<long?> ReadWebhookReferenceAsync(string body);
}
