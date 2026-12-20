using FlowerShop.Application.Interfaces.Services;
using FlowerShop.Domain.Interfaces.Repositories;
using Microsoft.Extensions.Logging;

namespace FlowerShop.Application.Services;

public sealed class PaymentReconciliationService(
    IPaymentReadRepository payments,
    IOnlinePaymentService onlinePayments,
    IOrderCancellationService cancellation,
    TimeProvider timeProvider,
    ILogger<PaymentReconciliationService> logger) : IPaymentReconciliationService
{
    // For a transfer in the last second, and for a link that is still being created.
    private static readonly TimeSpan Grace = TimeSpan.FromMinutes(1);

    // Without an answer from the gateway the stock is not held longer than this. The link stays
    // open here, so money that did arrive is still found later and marked for refund.
    private static readonly TimeSpan LongestWait = TimeSpan.FromHours(1);

    public async Task RunAsync(CancellationToken cancellationToken = default)
    {
        var dueBefore = timeProvider.GetUtcNow().UtcDateTime - Grace;
        var unanswered = new HashSet<Guid>();
        foreach (var attempt in await payments.GetLinksToCloseAsync(dueBefore, cancellationToken))
        {
            var orderId = attempt.Payment.OrderId;
            if (!await TryAsync(orderId, () => onlinePayments.CloseLinkAsync(attempt, orderId, cancellationToken)))
                unanswered.Add(orderId);
        }

        // Read after the links: payments found above are no longer in this list.
        foreach (var payment in await payments.GetExpiredAsync(dueBefore, cancellationToken))
        {
            if (unanswered.Contains(payment.OrderId) && payment.ExpiresAt > dueBefore - LongestWait) continue;
            await TryAsync(payment.OrderId,
                () => cancellation.CancelExpiredAsync(payment.OrderId, dueBefore, cancellationToken));
        }
    }

    private async Task<bool> TryAsync(Guid orderId, Func<Task> action)
    {
        try
        {
            await action();
            return true;
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            logger.LogWarning(ex, "Payment reconciliation failed for order {OrderId}", orderId);
            return false;
        }
    }
}
