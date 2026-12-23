using FlowerShop.Domain.Entities;
using FlowerShop.Domain.Enums;

namespace FlowerShop.Domain.Interfaces.Repositories;

public interface IAdminOrderReadRepository
{
    Task<(IReadOnlyList<Order> Orders, int TotalCount)>
        GetPageAsync(
            OrderStatus? status,
            Guid? customerUserId,
            string? orderCodeKeyword,
            int page,
            int pageSize,
            PaymentStatus? paymentStatus = null,
            CancellationToken cancellationToken = default);

    // Paid Payments from fromUtc until before toUtc, summed per local day. Days without money are left out.
    Task<IReadOnlyList<(DateOnly Date, decimal Amount, int OrderCount)>>
        GetRevenueByDayAsync(
            DateTime fromUtc,
            DateTime toUtc,
            TimeSpan localOffset,
            CancellationToken cancellationToken = default);

    Task<Order?> GetByIdAsync(
        Guid orderId,
        CancellationToken cancellationToken = default);
}
