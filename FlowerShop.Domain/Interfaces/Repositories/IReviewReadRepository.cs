using FlowerShop.Domain.Entities;
using FlowerShop.Domain.Enums;

namespace FlowerShop.Domain.Interfaces.Repositories;

public interface IReviewReadRepository
{
    Task<(IReadOnlyList<Review> Rows, int TotalCount)> GetPublicPageAsync(
        Guid productId, int? rating, int page, int pageSize,
        CancellationToken cancellationToken = default);

    Task<(IReadOnlyList<Review> Rows, int TotalCount)> GetCustomerPageAsync(
        Guid userId, ReviewStatus? status, int page, int pageSize,
        CancellationToken cancellationToken = default);

    Task<(IReadOnlyList<OrderItem> Rows, int TotalCount)> GetEligiblePageAsync(
        Guid userId, int page, int pageSize,
        CancellationToken cancellationToken = default);
}
