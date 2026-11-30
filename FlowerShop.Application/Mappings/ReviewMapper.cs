using FlowerShop.Application.DTOs.Reviews;
using FlowerShop.Domain.Entities;

namespace FlowerShop.Application.Mappings;

public static class ReviewMapper
{
    // The caller must verify the relationships and ownership before mapping.
    public static CustomerReviewDto ToCustomerDto(Review review, Order order,
        OrderItem item, Product product)
        => new(review.Id, item.Id, order.Id, order.OrderCode, item.ProductId,
            item.ProductName, product.IsActive, review.Rating, review.Comment,
            review.Status, review.ModerationReason,
            DateTime.SpecifyKind(review.CreatedAt, DateTimeKind.Utc),
            review.UpdatedAt is { } updated
                ? DateTime.SpecifyKind(updated, DateTimeKind.Utc) : null);

    public static AdminReviewDto ToAdminDto(Review review, Order order, OrderItem item, Product product)
        => new(review.Id, review.UserId, item.Id, order.Id, order.OrderCode, item.ProductId,
            item.ProductName, product.IsActive, review.Rating, review.Comment, review.Status,
            review.ModerationReason, review.ModeratedByUserId,
            review.ModeratedAt is { } moderated ? DateTime.SpecifyKind(moderated, DateTimeKind.Utc) : null,
            DateTime.SpecifyKind(review.CreatedAt, DateTimeKind.Utc),
            review.UpdatedAt is { } updated ? DateTime.SpecifyKind(updated, DateTimeKind.Utc) : null);
}
