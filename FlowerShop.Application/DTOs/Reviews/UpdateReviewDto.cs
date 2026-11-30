using System.ComponentModel.DataAnnotations;
using FlowerShop.Application.Common.Validation;

namespace FlowerShop.Application.DTOs.Reviews;

// PUT replaces the editable content. Omitted/null/blank Comment clears the comment.
public sealed class UpdateReviewDto : IValidatableObject
{
    public int? Rating { get; set; }
    public string? Comment { get; set; }

    public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
        => ReviewInputPolicy.ValidateContent(Rating, Comment);
}
