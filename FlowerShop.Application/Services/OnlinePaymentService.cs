using System.ComponentModel.DataAnnotations;
using System.Security.Cryptography;
using FlowerShop.Application.Common.Exceptions;
using FlowerShop.Application.DTOs.Orders;
using FlowerShop.Application.Interfaces.Services;
using FlowerShop.Domain.Entities;
using FlowerShop.Domain.Enums;
using FlowerShop.Domain.Interfaces;
using FlowerShop.Domain.Policies;

namespace FlowerShop.Application.Services;

// Gateway calls stay outside the transactions: a slow gateway must not hold an order lock.
public sealed class OnlinePaymentService(
    IUnitOfWork unitOfWork,
    IOnlinePaymentSettlementService settlement,
    TimeProvider timeProvider,
    IPaymentGateway? gateway = null) : IOnlinePaymentService
{
    // payOS accepts integers up to the largest one that JavaScript keeps exact.
    private const long MaxReference = 9_007_199_254_740_991;

    // Longer than one gateway call, so an attempt without a link is then surely abandoned.
    private static readonly TimeSpan LinkCreationTime = TimeSpan.FromMinutes(1);

    private IPaymentGateway Gateway => gateway ?? throw Conflict("ONLINE_PAYMENT_NOT_ENABLED");

    public async Task<PaymentLinkDto> OpenLinkAsync(
        Guid userId, Guid orderId, CancellationToken cancellationToken = default)
    {
        for (var round = 0; round < 2; round++)
        {
            var (attempt, expiresAt, isNew) = await GetOrAddAttemptAsync(userId, orderId, cancellationToken);
            if (isNew)
            {
                var url = await Gateway.CreateLinkAsync(
                    attempt.Reference, orderId, attempt.Amount, expiresAt, cancellationToken);
                await UpdateAttemptAsync(orderId, attempt.Id, x => x.CheckoutUrl = url, cancellationToken);
                return new PaymentLinkDto(url, expiresAt);
            }

            var state = await SyncAsync(attempt, orderId, cancellationToken);
            if (state?.Status == GatewayLinkStatus.Paid)
                throw Conflict("ONLINE_PAYMENT_ALREADY_RECEIVED");
            if (state?.Status == GatewayLinkStatus.Open)
            {
                if (attempt.CheckoutUrl is { } open) return new PaymentLinkDto(open, expiresAt);
                // The answer with this link was lost; nobody has seen it.
                await CloseLinkAsync(attempt, orderId, cancellationToken);
            }
        }
        throw Conflict("PAYMENT_LINK_BUSY");
    }

    public async Task<PaymentStateDto> RefreshAsync(
        Guid userId, Guid orderId, CancellationToken cancellationToken = default)
    {
        var (_, payment) = await GetOnlineOrderAsync(userId, orderId, cancellationToken);
        var attempt = await unitOfWork.GetRepository<PaymentAttempt>().GetByAsync(
            x => x.PaymentId == payment.Id && x.Status == PaymentAttemptStatus.Open &&
                 x.CheckoutUrl != null, cancellationToken: cancellationToken);
        if (attempt is null) return new PaymentStateDto(payment.Status);
        await SyncAsync(attempt, orderId, cancellationToken);
        return new PaymentStateDto((await GetOnlineOrderAsync(userId, orderId, cancellationToken)).Payment.Status);
    }

    public async Task<bool> HandleWebhookAsync(string body, CancellationToken cancellationToken = default)
    {
        if (await Gateway.ReadWebhookReferenceAsync(body) is not { } reference) return false;
        // The message only says "look again": the gateway itself gives the sum of all transfers.
        var attempt = await unitOfWork.GetRepository<PaymentAttempt>().GetByAsync(
            x => x.Reference == reference, cancellationToken: cancellationToken);
        // payOS sends a signed sample with an unknown reference when the address is registered.
        if (attempt is null) return true;
        var payment = await unitOfWork.GetRepository<Payment>().GetByIdAsync(
            attempt.PaymentId, cancellationToken: cancellationToken);
        await SyncAsync(attempt, payment!.OrderId, cancellationToken);
        return true;
    }

    public async Task CloseLinkAsync(
        PaymentAttempt attempt, Guid orderId, CancellationToken cancellationToken = default)
    {
        if ((await SyncAsync(attempt, orderId, cancellationToken))?.Status != GatewayLinkStatus.Open) return;
        await Gateway.CancelLinkAsync(attempt.Reference, cancellationToken);
        // Money can arrive until the gateway has closed the link.
        await SyncAsync(attempt, orderId, cancellationToken);
    }

    private async Task<GatewayLinkState?> SyncAsync(
        PaymentAttempt attempt, Guid orderId, CancellationToken cancellationToken)
    {
        var state = await Gateway.GetStateAsync(attempt.Reference, cancellationToken);
        if (state is { AmountPaid: > 0m, TransactionReference: { } transaction })
            await settlement.RecordReceivedAsync(attempt.Reference, state.AmountPaid, transaction, cancellationToken);
        if (state?.Status != GatewayLinkStatus.Open)
            await CloseAttemptAsync(orderId, attempt.Id, cancellationToken);
        return state;
    }

    private Task<(PaymentAttempt Attempt, DateTime ExpiresAt, bool IsNew)> GetOrAddAttemptAsync(
        Guid userId, Guid orderId, CancellationToken cancellationToken)
        => unitOfWork.ExecuteInLockedTransactionAsync($"flower-shop:order:{orderId:N}", async ct =>
        {
            var (order, payment) = await GetOnlineOrderAsync(userId, orderId, ct);
            if (payment.Status == PaymentStatus.Paid)
                throw Conflict("ONLINE_PAYMENT_ALREADY_RECEIVED");
            var now = timeProvider.GetUtcNow().UtcDateTime;
            if (order.Status != OrderStatus.Pending || payment.Status != PaymentStatus.Pending ||
                payment.ExpiresAt is not { } expires || expires <= now)
                throw Conflict("ONLINE_PAYMENT_EXPIRED");
            var expiresAt = DateTime.SpecifyKind(expires, DateTimeKind.Utc);

            var attempts = unitOfWork.GetRepository<PaymentAttempt>();
            var open = await attempts.GetByAsync(
                x => x.PaymentId == payment.Id && x.Status == PaymentAttemptStatus.Open, cancellationToken: ct);
            if (open is not null)
            {
                if (open.CheckoutUrl is null && open.CreatedAt + LinkCreationTime > now)
                    throw Conflict("PAYMENT_LINK_BUSY");
                return (open, expiresAt, false);
            }

            var bytes = RandomNumberGenerator.GetBytes(sizeof(long));
            var attempt = new PaymentAttempt
            {
                PaymentId = payment.Id,
                // Random, so that two environments on one payOS account do not collide.
                Reference = (BitConverter.ToInt64(bytes) & long.MaxValue) % MaxReference + 1,
                Amount = payment.Amount,
                CreatedAt = now
            };
            await attempts.AddAsync(attempt, ct);
            return (attempt, expiresAt, true);
        }, cancellationToken);

    private async Task<(Order Order, Payment Payment)> GetOnlineOrderAsync(
        Guid userId, Guid orderId, CancellationToken cancellationToken)
    {
        if (userId == Guid.Empty) throw new ValidationException("INVALID_USER_ID");
        var order = await unitOfWork.GetRepository<Order>().GetByAsync(
            x => x.Id == orderId && x.UserId == userId, cancellationToken: cancellationToken)
            ?? throw new BusinessException(BusinessErrorType.NotFound, "ORDER_NOT_FOUND");
        var payments = await unitOfWork.GetRepository<Payment>().FindAsync(
            x => x.OrderId == orderId, cancellationToken: cancellationToken);
        if (payments.Count != 1 || !PaymentLifecyclePolicy.IsOnline(payments[0].Method))
            throw Conflict("ORDER_PAYMENT_STATE_INVALID");
        return (order, payments[0]);
    }

    private Task CloseAttemptAsync(Guid orderId, Guid attemptId, CancellationToken cancellationToken)
        => UpdateAttemptAsync(orderId, attemptId, x =>
        {
            if (x.Status == PaymentAttemptStatus.Open) x.Status = PaymentAttemptStatus.Closed;
        }, cancellationToken);

    private Task<bool> UpdateAttemptAsync(
        Guid orderId, Guid attemptId, Action<PaymentAttempt> change, CancellationToken cancellationToken)
        => unitOfWork.ExecuteInLockedTransactionAsync($"flower-shop:order:{orderId:N}", async ct =>
        {
            var attempt = (await unitOfWork.GetRepository<PaymentAttempt>().GetByIdAsync(
                attemptId, trackChanges: true, cancellationToken: ct))!;
            change(attempt);
            attempt.UpdatedAt = timeProvider.GetUtcNow().UtcDateTime;
            return true;
        }, cancellationToken);

    private static BusinessException Conflict(string code) => new(BusinessErrorType.Conflict, code);
}
