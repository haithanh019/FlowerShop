using System.ComponentModel.DataAnnotations;
using FlowerShop.Application.Common.Notifications;
using FlowerShop.Application.Common.Concurrency;
using FlowerShop.Application.Common.Exceptions;
using FlowerShop.Application.Common.Validation;
using FlowerShop.Application.DTOs.Orders;
using FlowerShop.Application.Interfaces.Services;
using FlowerShop.Domain.Entities;
using FlowerShop.Domain.Enums;
using FlowerShop.Domain.Interfaces;
using FlowerShop.Domain.Interfaces.Repositories;
using FlowerShop.Domain.Policies;

namespace FlowerShop.Application.Services;

public sealed class OrderCancellationService(
    IUnitOfWork unitOfWork,
    IProductStockRepository stockRepository,
    IVoucherUsageReadRepository voucherUsageRead,
    IVoucherUsageWriteRepository voucherUsageWrite)
    : IOrderCancellationService
{
    public Task<OrderStatusUpdateResultDto> CancelByCustomerAsync(
        Guid customerUserId, Guid orderId, CancellationToken cancellationToken = default)
        => CancelAsync(customerUserId, orderId, UserRole.Customer, null, cancellationToken);

    public Task<OrderStatusUpdateResultDto> CancelByAdminAsync(
        Guid adminUserId, Guid orderId, CancellationToken cancellationToken = default)
        => CancelAsync(adminUserId, orderId, UserRole.Admin, null, cancellationToken);

    public Task<OrderStatusUpdateResultDto> CancelExpiredAsync(
        Guid orderId, DateTime expiredBeforeUtc, CancellationToken cancellationToken = default)
        => CancelAsync(null, orderId, UserRole.Customer, expiredBeforeUtc, cancellationToken);

    // Without an actor the order must have expired. The same statuses as for a customer apply.
    private async Task<OrderStatusUpdateResultDto> CancelAsync(
        Guid? actorUserId, Guid orderId, UserRole actorRole, DateTime? expiredBefore,
        CancellationToken cancellationToken)
    {
        if (actorUserId == Guid.Empty)
            throw new ValidationException("ACTOR_USER_ID_REQUIRED");
        if (orderId == Guid.Empty)
            throw new ValidationException("ORDER_ID_REQUIRED");

        return await unitOfWork.ExecuteInLockedTransactionAsync(
            $"flower-shop:order:{orderId:N}", async ct =>
            {
                if (actorUserId is not null && await unitOfWork.GetRepository<User>().GetByAsync(
                    x => x.Id == actorUserId && x.IsActive && x.Role == actorRole,
                    cancellationToken: ct) is null)
                    throw new BusinessException(
                        BusinessErrorType.Unauthorized, "ORDER_CANCEL_ACCESS_REQUIRED");
                var order = await unitOfWork.GetRepository<Order>().GetByIdAsync(
                    orderId, trackChanges: true, cancellationToken: ct);

                if (order is null || (actorUserId is not null && actorRole == UserRole.Customer && order.UserId != actorUserId))
                    throw new BusinessException(BusinessErrorType.NotFound, "ORDER_NOT_FOUND");

                // A repeat cancellation must not restore stock or usage twice.
                if (order.Status == OrderStatus.Cancelled)
                    throw Conflict("ORDER_ALREADY_CANCELLED");
                if (!OrderStatusTransitionPolicy.RequiresStockRestoration(
                        order.Status, OrderStatus.Cancelled, actorRole))
                    throw Conflict("INVALID_ORDER_STATUS_TRANSITION");

                var payments = await unitOfWork.GetRepository<Payment>().FindAsync(
                    x => x.OrderId == orderId, trackChanges: true, cancellationToken: ct);
                if (!OrderFinancialConsistency.HasValidPayment(order, payments) ||
                    !CanCancelPayment(payments[0]))
                    throw Conflict("PAYMENT_NOT_CANCELLABLE");
                var payment = payments[0];
                // Paid in the meantime, or never an online order.
                if (actorUserId is null && !(payment.Status == PaymentStatus.Pending && payment.ExpiresAt <= expiredBefore))
                    throw Conflict("PAYMENT_NOT_CANCELLABLE");
                // A transfer of another amount never settles the payment, but it is still money to return.
                var hasMoney = payment.Status == PaymentStatus.Paid ||
                    (PaymentLifecyclePolicy.IsOnline(payment.Method) &&
                     await unitOfWork.GetRepository<PaymentAttempt>().GetByAsync(
                         x => x.PaymentId == payment.Id && x.ReceivedAmount > 0m, cancellationToken: ct) is not null);

                var orderItems = await unitOfWork.GetRepository<OrderItem>().FindAsync(
                    x => x.OrderId == orderId, cancellationToken: ct);
                if (!OrderFinancialConsistency.HasValidOrderItems(order, orderItems))
                    throw Conflict("INVALID_ORDER_ITEMS");

                // Order -> Voucher -> Product stock. Never acquire the voucher lock
                // after restoring product stock. All writes share the current transaction.
                await RestoreVoucherUsageAsync(order, ct);

                foreach (var item in orderItems.OrderBy(x => x.ProductId))
                {
                    if (!await stockRepository.TryIncreaseAsync(item.ProductId, item.Quantity, ct))
                        throw Conflict("STOCK_RESTORATION_FAILED");
                }

                var now = DateTime.UtcNow;
                var previousStatus = order.Status;
                order.Status = OrderStatus.Cancelled;
                order.UpdatedAt = now;
                payment.Status = hasMoney ? PaymentStatus.RefundPending : PaymentStatus.Cancelled;
                payment.UpdatedAt = now;
                await OrderNotificationWriter.StageStatusAsync(unitOfWork, order, now, ct);
                if (actorUserId is not null && actorRole == UserRole.Customer)
                    await OrderNotificationWriter.QueueAsync(unitOfWork, OutboxMessageKind.ShopOrderCancelled, order.Id, now, ct);
                if (hasMoney || actorUserId is null)
                    await OrderNotificationWriter.StagePaymentAsync(unitOfWork, order,
                        hasMoney ? NotificationEventKind.RefundPending : NotificationEventKind.PaymentFailed, now, ct);

                // Keep VoucherId, fingerprint, monetary snapshots and cart unchanged.
                // UnitOfWork saves and commits, or rolls back all writes on failure.
                return new OrderStatusUpdateResultDto(order.Id, order.OrderCode,
                    previousStatus, order.Status, now);
            }, cancellationToken);
    }

    private async Task RestoreVoucherUsageAsync(Order order, CancellationToken ct)
    {
        if (order.VoucherId is not Guid voucherId)
            return;

        // A linked order must contain a genuine positive voucher discount.
        // Do not reinterpret or repair anomalous historical financial snapshots.
        if (voucherId == Guid.Empty || order.DiscountAmount <= 0m)
            throw Conflict("ORDER_VOUCHER_DATA_INVALID");

        await unitOfWork.AcquireTransactionLockAsync(VoucherLockKeys.ForId(voucherId), ct);

        // Fresh no-tracking read after taking the same lock used by redemption/admin.
        var voucher = await unitOfWork.GetRepository<Voucher>().GetByIdAsync(
            voucherId, trackChanges: false, cancellationToken: ct)
            ?? throw Conflict("ORDER_VOUCHER_DATA_INVALID");

        // This order is still non-cancelled, so its use must be included in the count.
        var actualUsedCount = await voucherUsageRead.CountNonCancelledOrdersAsync(
            voucherId, cancellationToken: ct);
        if (voucher.UsedCount <= 0 || actualUsedCount != voucher.UsedCount)
            throw Conflict("VOUCHER_USAGE_INCONSISTENT");

        // Do not evaluate current eligibility: inactive, expired and exhausted
        // vouchers must still release their previously committed uses.
        if (!await voucherUsageWrite.TryDecrementAsync(voucherId, voucher.UsedCount, ct))
            throw Conflict("VOUCHER_USAGE_RESTORATION_FAILED");
    }

    // Collected COD stays with the shop's own process; received online money is returned instead.
    private static bool CanCancelPayment(Payment payment) => payment.Status switch
    {
        PaymentStatus.Pending => !payment.PaidAt.HasValue,
        PaymentStatus.Paid => PaymentLifecyclePolicy.IsOnline(payment.Method) && payment.PaidAt.HasValue,
        _ => false
    };

    private static BusinessException Conflict(string code) => new(BusinessErrorType.Conflict, code);
}
