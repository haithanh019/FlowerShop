using System.ComponentModel.DataAnnotations;
using FlowerShop.Application.Common.Exceptions;
using FlowerShop.Application.Common.Notifications;
using FlowerShop.Application.DTOs.Orders;
using FlowerShop.Application.Interfaces.Services;
using FlowerShop.Domain.Entities;
using FlowerShop.Domain.Enums;
using FlowerShop.Domain.Interfaces;

namespace FlowerShop.Application.Services;

public sealed class PaymentRefundService(
    IUnitOfWork unitOfWork,
    TimeProvider timeProvider) : IPaymentRefundService
{
    public Task<PaymentStateDto> ConfirmAsync(
        Guid adminUserId, Guid orderId, string transactionReference, CancellationToken cancellationToken = default)
    {
        var reference = transactionReference.Trim();
        if (reference.Length is 0 or > 100)
            throw new ValidationException("REFUND_REFERENCE_REQUIRED");

        return unitOfWork.ExecuteInLockedTransactionAsync($"flower-shop:order:{orderId:N}", async ct =>
        {
            if (await unitOfWork.GetRepository<User>().GetByAsync(
                x => x.Id == adminUserId && x.IsActive && x.Role == UserRole.Admin, cancellationToken: ct) is null)
                throw new BusinessException(BusinessErrorType.Unauthorized, "ADMIN_ACCESS_REQUIRED");
            var order = await unitOfWork.GetRepository<Order>().GetByIdAsync(orderId, cancellationToken: ct)
                ?? throw new BusinessException(BusinessErrorType.NotFound, "ORDER_NOT_FOUND");
            var payment = await unitOfWork.GetRepository<Payment>().GetByAsync(
                x => x.OrderId == orderId, trackChanges: true, cancellationToken: ct);

            // The same confirmation sent twice is not an error.
            if (payment?.Status == PaymentStatus.Refunded && payment.RefundReference == reference)
                return new PaymentStateDto(payment.Status);
            if (payment?.Status != PaymentStatus.RefundPending)
                throw new BusinessException(BusinessErrorType.Conflict, "PAYMENT_NOT_REFUNDABLE");

            var now = timeProvider.GetUtcNow().UtcDateTime;
            payment.Status = PaymentStatus.Refunded;
            payment.RefundReference = reference;
            payment.RefundedAt = now;
            payment.UpdatedAt = now;
            await OrderNotificationWriter.StagePaymentAsync(unitOfWork, order,
                NotificationEventKind.PaymentRefunded, now, ct);
            return new PaymentStateDto(payment.Status);
        }, cancellationToken);
    }
}
