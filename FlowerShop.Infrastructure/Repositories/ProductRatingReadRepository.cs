using FlowerShop.Domain.Interfaces.Repositories;
using FlowerShop.Domain.ReadModels;
using FlowerShop.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace FlowerShop.Infrastructure.Repositories;

public sealed class ProductRatingReadRepository(FlowerShopDbContext db) : IProductRatingReadRepository
{
    public IQueryable<ProductRatingRow> QueryActiveProducts() => BuildQuery(null);

    public Task<ProductRatingRow?> GetActiveByIdAsync(Guid productId,
        CancellationToken cancellationToken = default)
        => BuildQuery(productId).FirstOrDefaultAsync(cancellationToken);

    private IQueryable<ProductRatingRow> BuildQuery(Guid? productId)
    {
        var products = db.Products.AsNoTracking().Where(x => x.IsActive);
        var reviews = db.Reviews.AsNoTracking().PublishedForActiveProducts();
        if (productId.HasValue)
        {
            products = products.Where(x => x.Id == productId.Value);
            reviews = reviews.Where(x => x.ProductId == productId.Value);
        }

        // SQL GROUP BY + AVG/COUNT. Use nullable aggregate columns so a LEFT JOIN
        // with no reviews produces a null average and zero counts.
        // SQL Server ROUND rounds midpoint ties away from zero. All public reads
        // share this SQL expression, including filtering and ordering in OData.
        var totals = reviews.GroupBy(x => x.ProductId).Select(g => new
        {
            ProductId = g.Key,
            AverageRating = (decimal?)Math.Round(g.Average(x => (decimal)x.Rating), 2),
            ReviewCount = (int?)g.Count(),
            OneStarCount = (int?)g.Count(x => x.Rating == 1),
            TwoStarCount = (int?)g.Count(x => x.Rating == 2),
            ThreeStarCount = (int?)g.Count(x => x.Rating == 3),
            FourStarCount = (int?)g.Count(x => x.Rating == 4),
            FiveStarCount = (int?)g.Count(x => x.Rating == 5)
        });

        return from product in products
               join aggregate in totals on product.Id equals aggregate.ProductId into matches
               from aggregate in matches.DefaultIfEmpty()
               select new ProductRatingRow
               {
                   Product = product,
                   AverageRating = aggregate!.AverageRating,
                   ReviewCount = aggregate!.ReviewCount ?? 0,
                   OneStarCount = aggregate!.OneStarCount ?? 0,
                   TwoStarCount = aggregate!.TwoStarCount ?? 0,
                   ThreeStarCount = aggregate!.ThreeStarCount ?? 0,
                   FourStarCount = aggregate!.FourStarCount ?? 0,
                   FiveStarCount = aggregate!.FiveStarCount ?? 0
               };
    }
}
