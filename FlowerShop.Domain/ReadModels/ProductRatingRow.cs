using FlowerShop.Domain.Entities;

namespace FlowerShop.Domain.ReadModels;

// Read model only: not an entity and not registered in the EF model.
public sealed class ProductRatingRow
{
    public Product Product { get; init; } = null!;
    public decimal? AverageRating { get; init; }
    public int ReviewCount { get; init; }
    public int OneStarCount { get; init; }
    public int TwoStarCount { get; init; }
    public int ThreeStarCount { get; init; }
    public int FourStarCount { get; init; }
    public int FiveStarCount { get; init; }
}
