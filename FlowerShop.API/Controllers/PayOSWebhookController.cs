using System.Text;
using FlowerShop.Application.Interfaces.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace FlowerShop.API.Controllers;

// Called by payOS, not by the website. The signature in the body takes the place of a sign-in.
[ApiController]
[Route("api/payments/payos/webhook")]
[AllowAnonymous]
public sealed class PayOSWebhookController(IOnlinePaymentService payments) : ControllerBase
{
    [HttpPost]
    [RequestSizeLimit(32 * 1024)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    [ProducesResponseType(StatusCodes.Status503ServiceUnavailable)]
    public async Task<IActionResult> Receive(CancellationToken cancellationToken)
    {
        // The exact text is signed, so it is read before any JSON binding.
        using var reader = new StreamReader(Request.Body, Encoding.UTF8);
        var body = await reader.ReadToEndAsync(cancellationToken);
        return await payments.HandleWebhookAsync(body, cancellationToken) ? NoContent() : BadRequest();
    }
}
