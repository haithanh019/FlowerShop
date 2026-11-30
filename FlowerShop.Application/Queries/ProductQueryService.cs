using FlowerShop.Application.DTOs.Products;
using FlowerShop.Application.Interfaces.Queries;
using FlowerShop.Application.Mappings;
using FlowerShop.Domain.Entities;
using FlowerShop.Domain.Interfaces.Repositories;

namespace FlowerShop.Application.Queries;

public sealed class ProductQueryService(
    IReadOnlyQueryRepository<Product> queryRepository,
    IGenericRepository<Product> productRepository,
    IProductRatingReadRepository ratings)
    : IProductQueryService
{
    public IQueryable<ProductODataDto> QueryProducts()
        => ratings.QueryActiveProducts().Select(ProductRatingMapper.Projection);

    public async Task<ProductODataDto?> GetByIdAsync(
        Guid id,
        CancellationToken cancellationToken = default)
    {
        var row = await ratings.GetActiveByIdAsync(id, cancellationToken);
        return row is null ? null : ProductRatingMapper.ToDto(row);
    }

    public IQueryable<AdminProductODataDto> QueryAdminProducts()
        => queryRepository.Query().Select(ProductMapper.AdminProjection);

    public async Task<AdminProductODataDto?> GetAdminByIdAsync(
        Guid id,
        CancellationToken cancellationToken = default)
    {
        var product = await productRepository.GetByIdAsync(id,
            cancellationToken: cancellationToken);
        return product?.ToAdminDto();
    }
}
