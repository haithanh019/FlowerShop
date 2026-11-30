namespace FlowerShop.Application.DTOs.Reviews;

// Public projection of a Published review on an active product.
// ReviewerLabel must be generic, never an account name or identifier.
public sealed record ReviewDto(
    Guid ReviewId,
    int Rating,
    string? Comment,
    string ReviewerLabel,
    DateTime CreatedAtUtc,
    DateTime? UpdatedAtUtc);
