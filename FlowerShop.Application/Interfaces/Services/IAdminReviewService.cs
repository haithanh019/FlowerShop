using FlowerShop.Application.DTOs.Reviews;

namespace FlowerShop.Application.Interfaces.Services;

public interface IAdminReviewService
{
    Task<AdminReviewDto> UpdateStatusAsync(Guid adminUserId, Guid reviewId,
        UpdateReviewStatusDto dto, CancellationToken cancellationToken = default);
}
