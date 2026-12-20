using System.ComponentModel.DataAnnotations;

namespace FlowerShop.Application.DTOs.Orders;

public sealed record ConfirmRefundRequestDto
{
    // The code of the shop's own bank transfer.
    [Required]
    [StringLength(100)]
    public string TransactionReference { get; init; } = string.Empty;
}
