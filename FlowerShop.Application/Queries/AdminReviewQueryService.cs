using System.ComponentModel.DataAnnotations;
using FlowerShop.Application.Common.Exceptions;
using FlowerShop.Application.DTOs.Reviews;
using FlowerShop.Application.Interfaces.Queries;
using FlowerShop.Application.Interfaces.Services;
using FlowerShop.Application.Mappings;
using FlowerShop.Domain.Enums;
using FlowerShop.Domain.Interfaces.Repositories;

namespace FlowerShop.Application.Queries;

public sealed class AdminReviewQueryService(IAdminReviewReadRepository reviews,
    IUserAccessService userAccessService) : IAdminReviewQueryService
{
    public async Task<ReviewPageDto<AdminReviewDto>> GetPageAsync(Guid adminUserId,
        Guid? productId = null, Guid? userId = null, ReviewStatus? status = null,
        int? rating = null, int page = 1, int pageSize = 10,
        CancellationToken cancellationToken = default)
    {
        if (adminUserId == Guid.Empty) throw new ValidationException("ADMIN_USER_ID_REQUIRED");
        if (!await userAccessService.IsActiveWithRoleAsync(adminUserId, nameof(UserRole.Admin), cancellationToken))
            throw new BusinessException(BusinessErrorType.Unauthorized, "ADMIN_ACCESS_REQUIRED");
        if (productId == Guid.Empty) throw new ValidationException("PRODUCT_ID_REQUIRED");
        if (userId == Guid.Empty) throw new ValidationException("USER_ID_REQUIRED");
        if (status.HasValue && !Enum.IsDefined(status.Value)) throw new ValidationException("REVIEW_STATUS_INVALID");
        if (rating is < 1 or > 5) throw new ValidationException("RATING_OUT_OF_RANGE");
        if (page < 1) throw new ValidationException("PAGE_MUST_BE_POSITIVE");
        if (pageSize is < 1 or > 50) throw new ValidationException("PAGE_SIZE_OUT_OF_RANGE");
        if (((long)page - 1) * pageSize > int.MaxValue) throw new ValidationException("PAGE_OUT_OF_RANGE");
        var (rows, total) = await reviews.GetPageAsync(productId, userId, status, rating, page, pageSize, cancellationToken);
        var items = rows.Select(x => ReviewMapper.ToAdminDto(x, x.OrderItem.Order, x.OrderItem, x.Product)).ToArray();
        return new(items, page, pageSize, total, total == 0 ? 0 : 1 + (total - 1) / pageSize);
    }
}
