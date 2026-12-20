using System.ComponentModel.DataAnnotations;

namespace FlowerShop.Application.DTOs.Auth;

public class VerifyEmailDto
{
    [Required(ErrorMessage = "ACCOUNT_CODE_REQUIRED")]
    [StringLength(100, ErrorMessage = "ACCOUNT_CODE_TOO_LONG")]
    public string Code { get; set; } = string.Empty;
}
