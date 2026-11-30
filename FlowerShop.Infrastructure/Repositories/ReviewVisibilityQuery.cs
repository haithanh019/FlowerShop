using FlowerShop.Domain.Entities;
using FlowerShop.Domain.Enums;

namespace FlowerShop.Infrastructure.Repositories;

internal static class ReviewVisibilityQuery
{
    // Keep the same public predicate for lists and all rating aggregates.
    // Historical payment anomalies are checked by integrity audits, not public reads.
    internal static IQueryable<Review> PublishedForActiveProducts(this IQueryable<Review> reviews)
        => reviews.Where(x => x.Product.IsActive && x.Status == ReviewStatus.Published &&
            x.OrderItem.ProductId == x.ProductId && x.OrderItem.Order.UserId == x.UserId);
}
