using FlowerShop.Domain.ReadModels;

namespace FlowerShop.Domain.Interfaces.Repositories;

public interface IProductRatingReadRepository
{
    // Remains composable for public OData filters, ordering and pagination.
    IQueryable<ProductRatingRow> QueryActiveProducts();

    Task<ProductRatingRow?> GetActiveByIdAsync(Guid productId,
        CancellationToken cancellationToken = default);
}
