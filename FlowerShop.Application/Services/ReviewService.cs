using System.ComponentModel.DataAnnotations;
using FlowerShop.Application.Common.Concurrency;
using FlowerShop.Application.Common.Exceptions;
using FlowerShop.Application.Common.Validation;
using FlowerShop.Application.DTOs.Reviews;
using FlowerShop.Application.Interfaces.Services;
using FlowerShop.Application.Mappings;
using FlowerShop.Domain.Entities;
using FlowerShop.Domain.Enums;
using FlowerShop.Domain.Interfaces;
using FlowerShop.Domain.Policies;

namespace FlowerShop.Application.Services;

public sealed class ReviewService(
    IUnitOfWork unitOfWork,
    IUserAccessService userAccessService,
    TimeProvider timeProvider) : IReviewService
{
    public async Task<CustomerReviewDto> CreateAsync(Guid userId, CreateReviewDto dto,
        CancellationToken cancellationToken = default)
    {
        ValidateId(userId, "USER_ID_REQUIRED");
        ValidateDto(dto);
        return await unitOfWork.ExecuteInLockedTransactionAsync(
            ReviewLockKeys.ForOrderItem(dto.OrderItemId), async ct =>
            {
                await EnsureCustomerAsync(userId, ct);
                var purchase = await LoadOwnedPurchaseAsync(userId, dto.OrderItemId, ct);
                await EnsureVerifiedPurchaseAsync(purchase.Order, ct);

                // All statuses count, including terminal soft-deleted rows.
                var reviews = unitOfWork.GetRepository<Review>();
                if (await reviews.GetByAsync(x => x.OrderItemId == purchase.Item.Id,
                        cancellationToken: ct) is not null)
                    throw Conflict("REVIEW_ALREADY_EXISTS");

                var review = new Review
                {
                    UserId = userId,
                    ProductId = purchase.Item.ProductId,
                    OrderItemId = purchase.Item.Id,
                    Rating = dto.Rating!.Value,
                    Comment = ReviewInputPolicy.NormalizeComment(dto.Comment),
                    Status = ReviewStatus.Published,
                    CreatedAt = NowUtc()
                };
                await reviews.AddAsync(review, ct);
                return ReviewMapper.ToCustomerDto(review, purchase.Order, purchase.Item, purchase.Product);
            }, cancellationToken);
    }

    public async Task<CustomerReviewDto> UpdateAsync(Guid userId, Guid reviewId, UpdateReviewDto dto,
        CancellationToken cancellationToken = default)
    {
        ValidateId(userId, "USER_ID_REQUIRED");
        ValidateId(reviewId, "REVIEW_ID_REQUIRED");
        ValidateDto(dto);
        return await unitOfWork.ExecuteInTransactionAsync(async ct =>
        {
            await EnsureCustomerAsync(userId, ct);
            var review = await LoadLockedOwnedReviewAsync(userId, reviewId, ct);
            if (!ReviewStatusTransitionPolicy.CanEdit(review.Status, UserRole.Customer))
                throw Conflict("REVIEW_NOT_EDITABLE");

            var purchase = await LoadOwnedPurchaseAsync(userId, review.OrderItemId, ct);
            EnsureReviewLink(review, purchase);
            await EnsureVerifiedPurchaseAsync(purchase.Order, ct);

            var rating = dto.Rating!.Value;
            var comment = ReviewInputPolicy.NormalizeComment(dto.Comment);
            if (review.Rating != rating || !StringComparer.Ordinal.Equals(review.Comment, comment))
            {
                review.Rating = rating;
                review.Comment = comment;
                review.UpdatedAt = NowUtc();
            }
            // Never change visibility, identity or moderation metadata on a content edit.
            return ReviewMapper.ToCustomerDto(review, purchase.Order, purchase.Item, purchase.Product);
        }, cancellationToken);
    }

    public async Task DeleteAsync(Guid userId, Guid reviewId,
        CancellationToken cancellationToken = default)
    {
        ValidateId(userId, "USER_ID_REQUIRED");
        ValidateId(reviewId, "REVIEW_ID_REQUIRED");
        _ = await unitOfWork.ExecuteInTransactionAsync(async ct =>
        {
            await EnsureCustomerAsync(userId, ct);
            var review = await LoadLockedOwnedReviewAsync(userId, reviewId, ct);
            if (!ReviewStatusTransitionPolicy.CanTransition(review.Status, ReviewStatus.Deleted, UserRole.Customer))
                throw Conflict("REVIEW_NOT_DELETABLE");

            // Allow an owner to withdraw a review even if payment data later became inconsistent.
            // Still verify the original ownership and product link before any write.
            var purchase = await LoadOwnedPurchaseAsync(userId, review.OrderItemId, ct);
            EnsureReviewLink(review, purchase);
            review.Status = ReviewStatus.Deleted;
            review.UpdatedAt = NowUtc();
            // Preserve content, identities and the latest moderation metadata.
            // Unconditional unique index prevents creation on this item ever again.
            return true;
        }, cancellationToken);
    }

    private async Task<Review> LoadLockedOwnedReviewAsync(Guid userId, Guid reviewId, CancellationToken ct)
    {
        var reviews = unitOfWork.GetRepository<Review>();
        var candidate = await reviews.GetByAsync(x => x.Id == reviewId && x.UserId == userId,
            trackChanges: false, cancellationToken: ct) ?? throw NotFound("REVIEW_NOT_FOUND");

        // Resolve only the immutable key before locking; never trust candidate status/content.
        await unitOfWork.AcquireTransactionLockAsync(ReviewLockKeys.ForOrderItem(candidate.OrderItemId), ct);
        return await reviews.GetByAsync(x => x.Id == reviewId && x.UserId == userId &&
                x.OrderItemId == candidate.OrderItemId, trackChanges: true, cancellationToken: ct)
            ?? throw NotFound("REVIEW_NOT_FOUND");
    }

    private async Task<Purchase> LoadOwnedPurchaseAsync(Guid userId, Guid orderItemId, CancellationToken ct)
    {
        // Navigation predicate is translated by the existing EF generic repository.
        // Return the same not-found error for absent and foreign items.
        var item = await unitOfWork.GetRepository<OrderItem>().GetByAsync(
            x => x.Id == orderItemId && x.Order.UserId == userId, cancellationToken: ct)
            ?? throw NotFound("ORDER_ITEM_NOT_FOUND");
        var order = await unitOfWork.GetRepository<Order>().GetByAsync(
            x => x.Id == item.OrderId && x.UserId == userId, cancellationToken: ct)
            ?? throw NotFound("ORDER_ITEM_NOT_FOUND");
        var product = await unitOfWork.GetRepository<Product>().GetByIdAsync(item.ProductId,
            cancellationToken: ct) ?? throw Conflict("REVIEW_PURCHASE_DATA_INVALID");
        return new Purchase(order, item, product);
    }

    private async Task EnsureVerifiedPurchaseAsync(Order order, CancellationToken ct)
    {
        // Delivered is terminal in the existing order lifecycle. No supported
        // settlement/cancellation/status mutation can change a delivered purchase.
        if (order.Status != OrderStatus.Delivered)
            throw Conflict("ORDER_NOT_DELIVERED");
        var payments = await unitOfWork.GetRepository<Payment>().FindAsync(
            x => x.OrderId == order.Id, cancellationToken: ct);
        if (!OrderFinancialConsistency.HasValidCodPayment(order, payments) ||
            payments[0].Status != PaymentStatus.Paid || !payments[0].PaidAt.HasValue)
            throw Conflict("ORDER_PAYMENT_STATE_INVALID");
        var items = await unitOfWork.GetRepository<OrderItem>().FindAsync(
            x => x.OrderId == order.Id, cancellationToken: ct);
        if (!OrderFinancialConsistency.HasValidOrderItems(order, items))
            throw Conflict("INVALID_ORDER_ITEMS");
    }

    private static void EnsureReviewLink(Review review, Purchase purchase)
    {
        if (review.OrderItemId != purchase.Item.Id || review.ProductId != purchase.Item.ProductId ||
            review.UserId != purchase.Order.UserId)
            throw Conflict("REVIEW_PURCHASE_DATA_INVALID");
    }

    private async Task EnsureCustomerAsync(Guid userId, CancellationToken ct)
    {
        if (!await userAccessService.IsActiveWithRoleAsync(userId, nameof(UserRole.Customer), ct))
            throw new BusinessException(BusinessErrorType.Unauthorized, "CUSTOMER_ACCESS_REQUIRED");
    }

    private DateTime NowUtc()
    {
        var utc = timeProvider.GetUtcNow().UtcDateTime;
        return utc.AddTicks(-(utc.Ticks % TimeSpan.TicksPerMillisecond));
    }

    private static void ValidateDto(object dto)
    {
        ArgumentNullException.ThrowIfNull(dto);
        Validator.ValidateObject(dto, new ValidationContext(dto), validateAllProperties: true);
    }

    private static void ValidateId(Guid id, string error)
    {
        if (id == Guid.Empty) throw new ValidationException(error);
    }

    private static BusinessException NotFound(string code) => new(BusinessErrorType.NotFound, code);
    private static BusinessException Conflict(string code) => new(BusinessErrorType.Conflict, code);
    private sealed record Purchase(Order Order, OrderItem Item, Product Product);
}
