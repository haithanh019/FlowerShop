namespace FlowerShop.Application.DTOs.Reviews;

// Published reviews only. AverageRating is null when ReviewCount is zero.
// The five buckets are counts, not percentages, and must sum to ReviewCount.
public sealed record ProductReviewSummaryDto(
    Guid ProductId,
    decimal? AverageRating,
    int ReviewCount,
    int OneStarCount,
    int TwoStarCount,
    int ThreeStarCount,
    int FourStarCount,
    int FiveStarCount);
