using System.Linq.Expressions;
using FlowerShop.Application.DTOs.Products;
using FlowerShop.Application.DTOs.Reviews;
using FlowerShop.Domain.ReadModels;

namespace FlowerShop.Application.Mappings;

public static class ProductRatingMapper
{
    public static readonly Expression<Func<ProductRatingRow, ProductODataDto>> Projection = row => new ProductODataDto
    {
        Id = row.Product.Id,
        Name = row.Product.Name,
        Slug = row.Product.Slug,
        Description = row.Product.Description,
        Price = row.Product.Price,
        CategoryId = row.Product.CategoryId,
        IsInStock = row.Product.StockQuantity > 0,
        CreatedAt = row.Product.CreatedAt,
        AverageRating = row.AverageRating,
        ReviewCount = row.ReviewCount
    };

    private static readonly Func<ProductRatingRow, ProductODataDto> Map = Projection.Compile();

    public static ProductODataDto ToDto(ProductRatingRow row) => Map(row);

    public static ProductReviewSummaryDto ToSummary(ProductRatingRow row) => new(
        row.Product.Id, row.AverageRating, row.ReviewCount, row.OneStarCount,
        row.TwoStarCount, row.ThreeStarCount, row.FourStarCount, row.FiveStarCount);
}
