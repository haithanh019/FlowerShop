using System.ComponentModel.DataAnnotations;
using FlowerShop.Domain.Enums;

namespace FlowerShop.Application.Common.Validation;

public static class ReviewInputPolicy
{
    public const int MaxCommentLength = 2000;
    public const int MaxModerationReasonLength = 500;

    public static string? NormalizeComment(string? value) => NormalizeText(value);
    public static string? NormalizeModerationReason(string? value) => NormalizeText(value);

    private static string? NormalizeText(string? value) =>
        string.IsNullOrWhiteSpace(value) ? null : value.Trim();

    // Length is measured in UTF-16 code units after normalization, matching nvarchar capacity.
    // The service must persist the normalized values, not the original DTO strings.
    public static List<ValidationResult> ValidateContent(int? rating, string? comment)
    {
        var errors = new List<ValidationResult>();
        if (rating is null)
            errors.Add(new ValidationResult("RATING_REQUIRED", ["Rating"]));
        else if (rating is < 1 or > 5)
            errors.Add(new ValidationResult("RATING_OUT_OF_RANGE", ["Rating"]));

        if (NormalizeComment(comment) is { Length: > MaxCommentLength })
            errors.Add(new ValidationResult("COMMENT_TOO_LONG", ["Comment"]));
        return errors;
    }

    public static List<ValidationResult> ValidateModeration(ReviewStatus? status, string? reason)
    {
        var errors = new List<ValidationResult>();
        var normalized = NormalizeModerationReason(reason);
        if (status is null)
            errors.Add(new ValidationResult("REVIEW_STATUS_REQUIRED", ["Status"]));
        else if (status is not (ReviewStatus.Published or ReviewStatus.Hidden))
            errors.Add(new ValidationResult("REVIEW_STATUS_INVALID", ["Status"]));

        if (normalized is { Length: > MaxModerationReasonLength })
            errors.Add(new ValidationResult("MODERATION_REASON_TOO_LONG", ["ModerationReason"]));

        if (status == ReviewStatus.Hidden && normalized is null)
            errors.Add(new ValidationResult("MODERATION_REASON_REQUIRED", ["ModerationReason"]));
        else if (status == ReviewStatus.Published && normalized is not null)
            errors.Add(new ValidationResult("MODERATION_REASON_NOT_ALLOWED", ["ModerationReason"]));
        return errors;
    }
}
