using FlowerShop.Application.DTOs.Orders;
using FlowerShop.Application.Interfaces.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace FlowerShop.API.Controllers;

[ApiController]
[Route("api/admin/orders")]
[Authorize(Roles = "Admin")]
public sealed class AdminOrderManagementController(
    IAdminOrderStatusService statusService,
    IOrderCancellationService cancellationService,
    ICodPaymentSettlementService codPaymentSettlementService,
    IPaymentRefundService refundService)
    : ControllerBase

{
    // PATCH /api/admin/orders/{orderId}/status
    [HttpPatch("{orderId:guid}/status")]
    [ProducesResponseType(
        typeof(OrderStatusUpdateResultDto),
        StatusCodes.Status200OK)]
    [ProducesResponseType(
        StatusCodes.Status400BadRequest)]
    [ProducesResponseType(
        StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(
        StatusCodes.Status403Forbidden)]
    [ProducesResponseType(
        StatusCodes.Status404NotFound)]
    [ProducesResponseType(
        StatusCodes.Status409Conflict)]
    public async Task<IActionResult> UpdateStatus(
        Guid orderId,
        [FromBody] UpdateOrderStatusRequestDto dto,
        CancellationToken cancellationToken)
    {
        if (!TryGetAdminUserId(out var adminUserId))
            return Unauthorized();

        // [ApiController] automatically rejects null,
        // missing, or invalid Status values.
        var result = await statusService.UpdateStatusAsync(
            adminUserId,
            orderId,
            dto.Status!.Value,
            cancellationToken);

        return Ok(result);
    }

    // POST /api/admin/orders/{orderId}/cancel
    [HttpPost("{orderId:guid}/cancel")]
    [ProducesResponseType(
        typeof(OrderStatusUpdateResultDto),
        StatusCodes.Status200OK)]
    [ProducesResponseType(
        StatusCodes.Status400BadRequest)]
    [ProducesResponseType(
        StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(
        StatusCodes.Status403Forbidden)]
    [ProducesResponseType(
        StatusCodes.Status404NotFound)]
    [ProducesResponseType(
        StatusCodes.Status409Conflict)]
    public async Task<IActionResult> Cancel(
        Guid orderId,
        CancellationToken cancellationToken)
    {
        if (!TryGetAdminUserId(out var adminUserId))
            return Unauthorized();

        var result =
            await cancellationService.CancelByAdminAsync(
                adminUserId,
                orderId,
                cancellationToken);

        return Ok(result);
    }


    // POST /api/admin/orders/{orderId}/payments/cod/confirm
    [HttpPost("{orderId:guid}/payments/cod/confirm")]
    [ProducesResponseType(
        typeof(CodPaymentSettlementResultDto),
        StatusCodes.Status200OK)]
    [ProducesResponseType(
        StatusCodes.Status400BadRequest)]
    [ProducesResponseType(
        StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(
        StatusCodes.Status403Forbidden)]
    [ProducesResponseType(
        StatusCodes.Status404NotFound)]
    [ProducesResponseType(
        StatusCodes.Status409Conflict)]
    public async Task<IActionResult> ConfirmCodPayment(
        Guid orderId,
        CancellationToken cancellationToken)
    {
        if (!TryGetAdminUserId(out var adminUserId))
            return Unauthorized();

        var result =
            await codPaymentSettlementService.ConfirmCollectedAsync(
                adminUserId,
                orderId,
                cancellationToken);

        return Ok(result);
    }


    // POST /api/admin/orders/{orderId}/payment/refund
    [HttpPost("{orderId:guid}/payment/refund")]
    [ProducesResponseType(typeof(PaymentStateDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> ConfirmRefund(
        Guid orderId,
        [FromBody] ConfirmRefundRequestDto dto,
        CancellationToken cancellationToken)
        => TryGetAdminUserId(out var adminUserId)
            ? Ok(await refundService.ConfirmAsync(
                adminUserId, orderId, dto.TransactionReference, cancellationToken))
            : Unauthorized();

    private bool TryGetAdminUserId(out Guid userId)
    {
        return Guid.TryParse(
            User.FindFirst("sub")?.Value,
            out userId)
            && userId != Guid.Empty;
    }
}
