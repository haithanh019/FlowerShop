namespace FlowerShop.Application.Interfaces.Services;

public enum OnlinePaymentResult
{
    // The gateway reported a reference that this shop did not create.
    Unknown,
    Paid,
    AlreadyRecorded,
    // The order is not settled; a person must look at the transfer.
    AmountMismatch,
    // The order was cancelled, or already paid by another link.
    RefundRequired
}

public interface IOnlinePaymentSettlementService
{
    // Records money that the gateway confirmed. The caller has verified the source.
    // Safe to repeat for the same transfer.
    Task<OnlinePaymentResult> RecordReceivedAsync(
        long reference,
        decimal amount,
        string transactionReference,
        CancellationToken cancellationToken = default);
}
