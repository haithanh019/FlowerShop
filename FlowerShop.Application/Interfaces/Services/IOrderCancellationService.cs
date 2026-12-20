using FlowerShop.Application.DTOs.Orders;

namespace FlowerShop.Application.Interfaces.Services;

public interface IOrderCancellationService
{
    Task<OrderStatusUpdateResultDto> CancelByCustomerAsync(
        Guid customerUserId,
        Guid orderId,
        CancellationToken cancellationToken = default);

    Task<OrderStatusUpdateResultDto> CancelByAdminAsync(
        Guid adminUserId,
        Guid orderId,
        CancellationToken cancellationToken = default);

    // For the shop itself: an online order that was not paid before the given time.
    Task<OrderStatusUpdateResultDto> CancelExpiredAsync(
        Guid orderId,
        DateTime expiredBeforeUtc,
        CancellationToken cancellationToken = default);
}
