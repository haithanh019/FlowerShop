using System.ComponentModel.DataAnnotations;
using FlowerShop.Application.Common.Validation;

namespace FlowerShop.Application.DTOs.Reviews;

public sealed class CreateReviewDto : IValidatableObject
{
    public Guid OrderItemId { get; set; }
    public int? Rating { get; set; }
    public string? Comment { get; set; }

    public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
    {
        var errors = ReviewInputPolicy.ValidateContent(Rating, Comment);
        if (OrderItemId == Guid.Empty)
            errors.Add(new ValidationResult("ORDER_ITEM_ID_REQUIRED", [nameof(OrderItemId)]));
        return errors;
    }
}
