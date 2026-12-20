using FlowerShop.Application.DTOs.Orders;
using FlowerShop.Application.Interfaces.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace FlowerShop.API.Controllers;

[ApiController]
[Route("api/orders/{orderId:guid}/payment")]
[Authorize(Roles = "Customer")]
[ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
[EnableRateLimiting("payment")]
public sealed class OnlinePaymentsController(IOnlinePaymentService payments) : ControllerBase
{
    // The payment page of an unpaid online order. Safe to repeat.
    [HttpPost("link")]
    [ProducesResponseType(typeof(PaymentLinkDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    [ProducesResponseType(StatusCodes.Status429TooManyRequests)]
    [ProducesResponseType(StatusCodes.Status503ServiceUnavailable)]
    public async Task<IActionResult> OpenLink(Guid orderId, CancellationToken cancellationToken)
        => TryGetUserId(out var userId)
            ? Ok(await payments.OpenLinkAsync(userId, orderId, cancellationToken))
            : Unauthorized();

    // Asks the gateway whether the money arrived.
    [HttpPost("refresh")]
    [ProducesResponseType(typeof(PaymentStateDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    [ProducesResponseType(StatusCodes.Status429TooManyRequests)]
    [ProducesResponseType(StatusCodes.Status503ServiceUnavailable)]
    public async Task<IActionResult> Refresh(Guid orderId, CancellationToken cancellationToken)
        => TryGetUserId(out var userId)
            ? Ok(await payments.RefreshAsync(userId, orderId, cancellationToken))
            : Unauthorized();

    private bool TryGetUserId(out Guid userId)
        => Guid.TryParse(User.FindFirst("sub")?.Value, out userId) && userId != Guid.Empty;
}
