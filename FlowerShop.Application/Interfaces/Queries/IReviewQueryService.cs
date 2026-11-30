using FlowerShop.Application.DTOs.Reviews;
using FlowerShop.Domain.Enums;

namespace FlowerShop.Application.Interfaces.Queries;

public interface IReviewQueryService
{
    Task<ProductReviewSummaryDto> GetPublicSummaryAsync(Guid productId,
        CancellationToken cancellationToken = default);

    Task<ReviewPageDto<ReviewDto>> GetPublicPageAsync(Guid productId, int? rating = null,
        int page = 1, int pageSize = 10, CancellationToken cancellationToken = default);

    Task<ReviewPageDto<CustomerReviewDto>> GetMyPageAsync(Guid userId, ReviewStatus? status = null,
        int page = 1, int pageSize = 10, CancellationToken cancellationToken = default);

    Task<ReviewPageDto<EligibleReviewItemDto>> GetEligibleItemsAsync(Guid userId,
        int page = 1, int pageSize = 10, CancellationToken cancellationToken = default);
}
