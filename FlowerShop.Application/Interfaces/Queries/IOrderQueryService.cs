using FlowerShop.Application.DTOs.Orders;
using FlowerShop.Domain.Enums;

namespace FlowerShop.Application.Interfaces.Queries;

public interface IOrderQueryService
{
    Task<OrderHistoryDto> GetHistoryAsync(
        Guid userId,
        int page = 1,
        int pageSize = 10,
        OrderStatus? status = null,
        CancellationToken cancellationToken = default);

    Task<OrderDetailDto> GetDetailAsync(
        Guid userId,
        Guid orderId,
        CancellationToken cancellationToken = default);
}
