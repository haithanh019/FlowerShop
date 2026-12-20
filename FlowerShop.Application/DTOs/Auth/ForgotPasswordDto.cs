using System.ComponentModel.DataAnnotations;
using FlowerShop.Application.Validators;

namespace FlowerShop.Application.DTOs.Auth;

public sealed class ForgotPasswordDto
{
    [Required(ErrorMessage = "EMAIL_REQUIRED")]
    [NormalizedEmail]
    public string Email { get; set; } = string.Empty;
}
