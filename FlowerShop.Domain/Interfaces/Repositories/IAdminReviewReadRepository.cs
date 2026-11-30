using FlowerShop.Domain.Entities;
using FlowerShop.Domain.Enums;

namespace FlowerShop.Domain.Interfaces.Repositories;

public interface IAdminReviewReadRepository
{
    Task<(IReadOnlyList<Review> Rows, int TotalCount)> GetPageAsync(Guid? productId,
        Guid? userId, ReviewStatus? status, int? rating, int page, int pageSize,
        CancellationToken cancellationToken = default);
}
