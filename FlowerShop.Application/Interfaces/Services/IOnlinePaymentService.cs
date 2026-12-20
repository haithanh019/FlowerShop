using FlowerShop.Application.DTOs.Orders;
using FlowerShop.Domain.Entities;

namespace FlowerShop.Application.Interfaces.Services;

public interface IOnlinePaymentService
{
    // Returns the usable payment page of an unpaid order, or makes a new one.
    Task<PaymentLinkDto> OpenLinkAsync(
        Guid userId,
        Guid orderId,
        CancellationToken cancellationToken = default);

    // Asks the gateway for the result, for when its own message has not arrived.
    Task<PaymentStateDto> RefreshAsync(
        Guid userId,
        Guid orderId,
        CancellationToken cancellationToken = default);

    // Makes the link unusable, after recording any money that arrived through it.
    Task CloseLinkAsync(
        PaymentAttempt attempt,
        Guid orderId,
        CancellationToken cancellationToken = default);

    // False when the message is not from the gateway.
    Task<bool> HandleWebhookAsync(
        string body,
        CancellationToken cancellationToken = default);
}
