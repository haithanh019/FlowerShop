using FlowerShop.Application.DTOs.Orders;

namespace FlowerShop.Application.Interfaces.Services;

public interface IPaymentRefundService
{
    // Records money that an Admin has already sent back. Nothing is transferred here.
    Task<PaymentStateDto> ConfirmAsync(
        Guid adminUserId,
        Guid orderId,
        string transactionReference,
        CancellationToken cancellationToken = default);
}
