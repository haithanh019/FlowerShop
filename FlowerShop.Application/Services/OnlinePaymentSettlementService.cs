using FlowerShop.Application.Common.Exceptions;
using FlowerShop.Application.Common.Notifications;
using FlowerShop.Application.Common.Validation;
using FlowerShop.Application.Interfaces.Services;
using FlowerShop.Domain.Entities;
using FlowerShop.Domain.Enums;
using FlowerShop.Domain.Interfaces;

namespace FlowerShop.Application.Services;

public sealed class OnlinePaymentSettlementService(
    IUnitOfWork unitOfWork,
    TimeProvider timeProvider) : IOnlinePaymentSettlementService
{
    public async Task<OnlinePaymentResult> RecordReceivedAsync(
        long reference,
        decimal amount,
        string transactionReference,
        CancellationToken cancellationToken = default)
    {
        ArgumentOutOfRangeException.ThrowIfNegativeOrZero(amount);
        ArgumentException.ThrowIfNullOrWhiteSpace(transactionReference);

        // These links never change, so they can be read before the order is locked.
        var known = await unitOfWork.GetRepository<PaymentAttempt>().GetByAsync(
            x => x.Reference == reference, cancellationToken: cancellationToken);
        if (known is null) return OnlinePaymentResult.Unknown;
        var orderId = (await unitOfWork.GetRepository<Payment>().GetByIdAsync(
            known.PaymentId, cancellationToken: cancellationToken))!.OrderId;

        // The same lock as cancellation and status changes: whoever is second sees the first result.
        return await unitOfWork.ExecuteInLockedTransactionAsync(
            $"flower-shop:order:{orderId:N}", async ct =>
            {
                var attempt = (await unitOfWork.GetRepository<PaymentAttempt>().GetByIdAsync(
                    known.Id, trackChanges: true, cancellationToken: ct))!;
                if (attempt.Status == PaymentAttemptStatus.Paid ||
                    attempt.TransactionReference == transactionReference)
                    return OnlinePaymentResult.AlreadyRecorded;

                var order = (await unitOfWork.GetRepository<Order>().GetByIdAsync(
                    orderId, cancellationToken: ct))!;
                var payments = await unitOfWork.GetRepository<Payment>().FindAsync(
                    x => x.OrderId == orderId, trackChanges: true, cancellationToken: ct);
                if (!OrderFinancialConsistency.HasValidPayment(order, payments))
                    throw new BusinessException(BusinessErrorType.Conflict, "ORDER_PAYMENT_STATE_INVALID");
                var payment = payments[0];

                var utc = timeProvider.GetUtcNow().UtcDateTime;
                var now = utc.AddTicks(-(utc.Ticks % TimeSpan.TicksPerMillisecond));
                attempt.ReceivedAmount = amount;
                attempt.TransactionReference = transactionReference;
                attempt.UpdatedAt = now;

                if (payment.Status == PaymentStatus.Pending)
                {
                    if (amount != attempt.Amount)
                    {
                        payment.FailureReason = "AMOUNT_MISMATCH";
                        payment.UpdatedAt = now;
                        await OrderNotificationWriter.QueueAsync(unitOfWork, OutboxMessageKind.ShopRefundNeeded, orderId, now, ct);
                        return OnlinePaymentResult.AmountMismatch;
                    }
                    Complete(attempt, payment, PaymentStatus.Paid, now);
                    payment.FailureReason = null;
                    await OrderNotificationWriter.StagePaymentAsync(unitOfWork, order,
                        NotificationEventKind.PaymentReceived, now, ct);
                    return OnlinePaymentResult.Paid;
                }

                // The money came too late. The order is not reopened: its stock may be sold.
                if (payment.Status == PaymentStatus.Cancelled)
                {
                    Complete(attempt, payment, PaymentStatus.RefundPending, now);
                    await OrderNotificationWriter.StagePaymentAsync(unitOfWork, order,
                        NotificationEventKind.RefundPending, now, ct);
                    return OnlinePaymentResult.RefundRequired;
                }

                // A second link of the same order was paid as well.
                attempt.Status = PaymentAttemptStatus.Paid;
                attempt.CompletedAt = now;
                payment.FailureReason = "DUPLICATE_PAYMENT";
                payment.UpdatedAt = now;
                await OrderNotificationWriter.QueueAsync(unitOfWork, OutboxMessageKind.ShopRefundNeeded, orderId, now, ct);
                return OnlinePaymentResult.RefundRequired;
            }, cancellationToken);
    }

    private static void Complete(PaymentAttempt attempt, Payment payment, PaymentStatus status, DateTime now)
    {
        attempt.Status = PaymentAttemptStatus.Paid;
        attempt.CompletedAt = now;
        payment.Status = status;
        payment.PaidAt = now;
        payment.ProviderTransactionId = attempt.TransactionReference;
        payment.UpdatedAt = now;
    }
}
