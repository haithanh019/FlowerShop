using System.ComponentModel.DataAnnotations;

namespace FlowerShop.Application.DTOs.Chat;

public sealed class SendChatMessageDto : IValidatableObject
{
    public const int MaxLength = 1000;

    public string? Content { get; set; }

    public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
    {
        if (string.IsNullOrWhiteSpace(Content))
            yield return new ValidationResult("CHAT_CONTENT_REQUIRED", [nameof(Content)]);
        else if (Content.Trim().Length > MaxLength)
            yield return new ValidationResult("CHAT_CONTENT_TOO_LONG", [nameof(Content)]);
    }
}
