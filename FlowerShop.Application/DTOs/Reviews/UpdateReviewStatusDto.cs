using System.ComponentModel.DataAnnotations;
using FlowerShop.Application.Common.Validation;
using FlowerShop.Domain.Enums;

namespace FlowerShop.Application.DTOs.Reviews;

// Admin moderation only. Deleted can be reached only by the Customer delete workflow.
public sealed class UpdateReviewStatusDto : IValidatableObject
{
    public ReviewStatus? Status { get; set; }
    public string? ModerationReason { get; set; }

    public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
        => ReviewInputPolicy.ValidateModeration(Status, ModerationReason);
}
