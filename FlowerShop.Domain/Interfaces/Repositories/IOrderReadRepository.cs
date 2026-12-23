using FlowerShop.Domain.Entities;
using FlowerShop.Domain.Enums;

namespace FlowerShop.Domain.Interfaces.Repositories;

public interface IOrderReadRepository
{
    Task<(IReadOnlyList<Order> Orders, int TotalCount)>
        GetPageByUserIdAsync(
            Guid userId,
            int page,
            int pageSize,
            OrderStatus? status = null,
            CancellationToken cancellationToken = default);

    Task<Order?> GetByIdAndUserIdAsync(
        Guid orderId,
        Guid userId,
        CancellationToken cancellationToken = default);
}
