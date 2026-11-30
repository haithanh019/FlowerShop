using FlowerShop.Application.DTOs.Reviews;
using FlowerShop.Domain.Enums;

namespace FlowerShop.Application.Interfaces.Queries;

public interface IAdminReviewQueryService
{
    Task<ReviewPageDto<AdminReviewDto>> GetPageAsync(Guid adminUserId,
        Guid? productId = null, Guid? userId = null, ReviewStatus? status = null,
        int? rating = null, int page = 1, int pageSize = 10,
        CancellationToken cancellationToken = default);
}
