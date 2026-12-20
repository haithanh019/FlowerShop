using FlowerShop.Application.DTOs.Orders;
using FlowerShop.Application.DTOs.Vouchers;

namespace FlowerShop.Application.Interfaces.Services;

public interface IVoucherPreviewService
{
    Task<VoucherPreviewResultDto> PreviewAsync(
        Guid userId,
        VoucherPreviewRequestDto dto,
        CancellationToken cancellationToken = default);

    // Same amounts as checkout, with or without a voucher.
    Task<CheckoutQuoteDto> QuoteAsync(
        Guid userId,
        CheckoutQuoteRequestDto dto,
        CancellationToken cancellationToken = default);
}
