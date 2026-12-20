using System.ComponentModel.DataAnnotations;
using FlowerShop.Application.Common.Validation;

namespace FlowerShop.Application.DTOs.Orders;

public sealed class CheckoutQuoteRequestDto : IValidatableObject
{
    public string? VoucherCode { get; set; }

    public IEnumerable<ValidationResult> Validate(ValidationContext validationContext) =>
        VoucherInputPolicy.ValidateCode(VoucherCode, nameof(VoucherCode), required: false);
}
