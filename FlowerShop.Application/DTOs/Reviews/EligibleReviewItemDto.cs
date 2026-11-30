namespace FlowerShop.Application.DTOs.Reviews;

// An owned, delivered, settled purchase without any review row (including Deleted).
// Eligibility is advisory: the create command must check it again under the item lock.
public sealed record EligibleReviewItemDto(
    Guid OrderItemId,
    Guid OrderId,
    string OrderCode,
    Guid ProductId,
    string ProductName,
    int Quantity,
    bool IsProductActive);
