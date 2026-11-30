using System.ComponentModel.DataAnnotations;
using FlowerShop.Application.Common.Exceptions;
using FlowerShop.Application.DTOs.Reviews;
using FlowerShop.Application.Interfaces.Queries;
using FlowerShop.Application.Interfaces.Services;
using FlowerShop.Application.Mappings;
using FlowerShop.Domain.Entities;
using FlowerShop.Domain.Enums;
using FlowerShop.Domain.Interfaces.Repositories;

namespace FlowerShop.Application.Queries;

public sealed class ReviewQueryService(
    IReviewReadRepository reviews,
    IGenericRepository<Product> products,
    IUserAccessService userAccessService,
    IProductRatingReadRepository ratings) : IReviewQueryService
{
    public async Task<ProductReviewSummaryDto> GetPublicSummaryAsync(Guid productId,
        CancellationToken cancellationToken = default)
    {
        if (productId == Guid.Empty) throw new ValidationException("PRODUCT_ID_REQUIRED");
        var row = await ratings.GetActiveByIdAsync(productId, cancellationToken)
            ?? throw new BusinessException(BusinessErrorType.NotFound, "PRODUCT_NOT_FOUND");
        return ProductRatingMapper.ToSummary(row);
    }

    public async Task<ReviewPageDto<ReviewDto>> GetPublicPageAsync(Guid productId, int? rating = null,
        int page = 1, int pageSize = 10, CancellationToken cancellationToken = default)
    {
        if (productId == Guid.Empty) throw new ValidationException("PRODUCT_ID_REQUIRED");
        if (rating is < 1 or > 5) throw new ValidationException("RATING_OUT_OF_RANGE");
        ValidatePage(page, pageSize);
        if (await products.GetByAsync(x => x.Id == productId && x.IsActive,
                cancellationToken: cancellationToken) is null)
            throw new BusinessException(BusinessErrorType.NotFound, "PRODUCT_NOT_FOUND");

        var (rows, total) = await reviews.GetPublicPageAsync(productId, rating, page, pageSize, cancellationToken);
        var items = rows.Select(x => new ReviewDto(x.Id, x.Rating, x.Comment, "Customer",
            DateTime.SpecifyKind(x.CreatedAt, DateTimeKind.Utc),
            x.UpdatedAt is { } updated ? DateTime.SpecifyKind(updated, DateTimeKind.Utc) : null)).ToArray();
        return ToPage(items, page, pageSize, total);
    }

    public async Task<ReviewPageDto<CustomerReviewDto>> GetMyPageAsync(Guid userId, ReviewStatus? status = null,
        int page = 1, int pageSize = 10, CancellationToken cancellationToken = default)
    {
        await EnsureCustomerAsync(userId, cancellationToken);
        if (status.HasValue && !Enum.IsDefined(status.Value)) throw new ValidationException("REVIEW_STATUS_INVALID");
        ValidatePage(page, pageSize);
        var (rows, total) = await reviews.GetCustomerPageAsync(userId, status, page, pageSize, cancellationToken);
        var items = rows.Select(x => ReviewMapper.ToCustomerDto(x, x.OrderItem.Order, x.OrderItem, x.Product)).ToArray();
        return ToPage(items, page, pageSize, total);
    }

    public async Task<ReviewPageDto<EligibleReviewItemDto>> GetEligibleItemsAsync(Guid userId,
        int page = 1, int pageSize = 10, CancellationToken cancellationToken = default)
    {
        await EnsureCustomerAsync(userId, cancellationToken);
        ValidatePage(page, pageSize);
        var (rows, total) = await reviews.GetEligiblePageAsync(userId, page, pageSize, cancellationToken);
        var items = rows.Select(x => new EligibleReviewItemDto(x.Id, x.OrderId, x.Order.OrderCode,
            x.ProductId, x.ProductName, x.Quantity, x.Product.IsActive)).ToArray();
        return ToPage(items, page, pageSize, total);
    }

    private async Task EnsureCustomerAsync(Guid userId, CancellationToken ct)
    {
        if (userId == Guid.Empty) throw new ValidationException("USER_ID_REQUIRED");
        if (!await userAccessService.IsActiveWithRoleAsync(userId, nameof(UserRole.Customer), ct))
            throw new BusinessException(BusinessErrorType.Unauthorized, "CUSTOMER_ACCESS_REQUIRED");
    }

    private static void ValidatePage(int page, int pageSize)
    {
        if (page < 1) throw new ValidationException("PAGE_MUST_BE_POSITIVE");
        if (pageSize is < 1 or > 50) throw new ValidationException("PAGE_SIZE_OUT_OF_RANGE");
        if (((long)page - 1) * pageSize > int.MaxValue) throw new ValidationException("PAGE_OUT_OF_RANGE");
    }

    private static ReviewPageDto<T> ToPage<T>(IReadOnlyList<T> items, int page, int pageSize, int total)
        => new(items, page, pageSize, total, total == 0 ? 0 : 1 + (total - 1) / pageSize);
}
