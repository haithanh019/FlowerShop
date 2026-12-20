using System.ComponentModel.DataAnnotations;

namespace FlowerShop.Application.DTOs.Auth;

// Password rules match RegisterDto.
public sealed class ResetPasswordDto : VerifyEmailDto
{
    [Required(ErrorMessage = "PASSWORD_REQUIRED")]
    [StringLength(128, MinimumLength = 8, ErrorMessage = "PASSWORD_LENGTH_INVALID")]
    [DataType(DataType.Password)]
    public string Password { get; set; } = string.Empty;

    [Required(ErrorMessage = "CONFIRM_PASSWORD_REQUIRED")]
    [Compare(nameof(Password), ErrorMessage = "PASSWORD_CONFIRMATION_MISMATCH")]
    [DataType(DataType.Password)]
    public string ConfirmPassword { get; set; } = string.Empty;
}
