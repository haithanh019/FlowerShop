using FlowerShop.Application.DTOs.Reviews;

namespace FlowerShop.Application.Interfaces.Services;

public interface IReviewService
{
    Task<CustomerReviewDto> CreateAsync(Guid userId, CreateReviewDto dto,
        CancellationToken cancellationToken = default);

    Task<CustomerReviewDto> UpdateAsync(Guid userId, Guid reviewId, UpdateReviewDto dto,
        CancellationToken cancellationToken = default);

    Task DeleteAsync(Guid userId, Guid reviewId,
        CancellationToken cancellationToken = default);
}
