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

public sealed class AdminReviewService(IUnitOfWork unitOfWork,
    IUserAccessService userAccessService, TimeProvider timeProvider) : IAdminReviewService
{
    public async Task<AdminReviewDto> UpdateStatusAsync(Guid adminUserId, Guid reviewId,
        UpdateReviewStatusDto dto, CancellationToken cancellationToken = default)
    {
        if (adminUserId == Guid.Empty) throw new ValidationException("ADMIN_USER_ID_REQUIRED");
        if (reviewId == Guid.Empty) throw new ValidationException("REVIEW_ID_REQUIRED");
        ArgumentNullException.ThrowIfNull(dto);
        Validator.ValidateObject(dto, new ValidationContext(dto), validateAllProperties: true);
        var target = dto.Status!.Value;
        var reason = ReviewInputPolicy.NormalizeModerationReason(dto.ModerationReason);
        return await unitOfWork.ExecuteInTransactionAsync(async ct =>
        {
            if (!await userAccessService.IsActiveWithRoleAsync(adminUserId, nameof(UserRole.Admin), ct))
                throw new BusinessException(BusinessErrorType.Unauthorized, "ADMIN_ACCESS_REQUIRED");
            var reviews = unitOfWork.GetRepository<Review>();
            var candidate = await reviews.GetByIdAsync(reviewId, trackChanges: false, cancellationToken: ct)
                ?? throw NotFound();
            // Share the immutable OrderItem lock with every customer mutation.
            await unitOfWork.AcquireTransactionLockAsync(ReviewLockKeys.ForOrderItem(candidate.OrderItemId), ct);
            var review = await reviews.GetByAsync(x => x.Id == reviewId && x.OrderItemId == candidate.OrderItemId,
                trackChanges: true, cancellationToken: ct) ?? throw NotFound();
            if (!ReviewStatusTransitionPolicy.CanTransition(review.Status, target, UserRole.Admin))
                throw Conflict("INVALID_REVIEW_STATUS_TRANSITION");
            var item = await unitOfWork.GetRepository<OrderItem>().GetByIdAsync(review.OrderItemId, cancellationToken: ct)
                ?? throw Conflict("REVIEW_PURCHASE_DATA_INVALID");
            var order = await unitOfWork.GetRepository<Order>().GetByIdAsync(item.OrderId, cancellationToken: ct)
                ?? throw Conflict("REVIEW_PURCHASE_DATA_INVALID");
            var product = await unitOfWork.GetRepository<Product>().GetByIdAsync(review.ProductId, cancellationToken: ct)
                ?? throw Conflict("REVIEW_PURCHASE_DATA_INVALID");
            if (item.ProductId != review.ProductId || order.UserId != review.UserId)
                throw Conflict("REVIEW_PURCHASE_DATA_INVALID");

            // Hiding must remain possible when historical financial data is inconsistent.
            // Restoring visibility requires a valid verified purchase again.
            if (target == ReviewStatus.Published)
            {
                if (order.Status != OrderStatus.Delivered) throw Conflict("ORDER_NOT_DELIVERED");
                var payments = await unitOfWork.GetRepository<Payment>().FindAsync(x => x.OrderId == order.Id,
                    cancellationToken: ct);
                if (!OrderFinancialConsistency.HasValidCodPayment(order, payments) ||
                    payments[0].Status != PaymentStatus.Paid || !payments[0].PaidAt.HasValue)
                    throw Conflict("ORDER_PAYMENT_STATE_INVALID");
                var items = await unitOfWork.GetRepository<OrderItem>().FindAsync(x => x.OrderId == order.Id,
                    cancellationToken: ct);
                if (!OrderFinancialConsistency.HasValidOrderItems(order, items)) throw Conflict("INVALID_ORDER_ITEMS");
            }
            var utc = timeProvider.GetUtcNow().UtcDateTime;
            var now = utc.AddTicks(-(utc.Ticks % TimeSpan.TicksPerMillisecond));
            review.Status = target;
            review.ModerationReason = reason;
            review.ModeratedAt = now;
            review.ModeratedByUserId = adminUserId;
            review.UpdatedAt = now;
            // Tracked update only; UnitOfWork saves and commits. Content and purchase remain unchanged.
            return ReviewMapper.ToAdminDto(review, order, item, product);
        }, cancellationToken);
    }

    private static BusinessException NotFound() => new(BusinessErrorType.NotFound, "REVIEW_NOT_FOUND");
    private static BusinessException Conflict(string code) => new(BusinessErrorType.Conflict, code);
}
