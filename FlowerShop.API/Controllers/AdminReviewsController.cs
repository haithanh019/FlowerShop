using FlowerShop.Application.DTOs.Reviews;
using FlowerShop.Application.Interfaces.Queries;
using FlowerShop.Application.Interfaces.Services;
using FlowerShop.Domain.Enums;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace FlowerShop.API.Controllers;

[ApiController]
[Route("api/admin/reviews")]
[Authorize(Roles = "Admin")]
[ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
[ProducesResponseType(StatusCodes.Status400BadRequest)]
[ProducesResponseType(StatusCodes.Status401Unauthorized)]
[ProducesResponseType(StatusCodes.Status403Forbidden)]
public sealed class AdminReviewsController(IAdminReviewQueryService queries,
    IAdminReviewService commands) : ControllerBase
{
    [HttpGet]
    [ProducesResponseType(typeof(ReviewPageDto<AdminReviewDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetPage([FromQuery] Guid? productId = null,
        [FromQuery] Guid? userId = null, [FromQuery] ReviewStatus? status = null,
        [FromQuery] int? rating = null, [FromQuery] int page = 1,
        [FromQuery] int pageSize = 10, CancellationToken cancellationToken = default)
    {
        if (!TryGetAdminId(out var adminId)) return Unauthorized();
        return Ok(await queries.GetPageAsync(adminId, productId, userId, status, rating,
            page, pageSize, cancellationToken));
    }

    [HttpPatch("{reviewId:guid}/status")]
    [ProducesResponseType(typeof(AdminReviewDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> UpdateStatus([FromRoute] Guid reviewId,
        [FromBody] UpdateReviewStatusDto dto, CancellationToken cancellationToken)
    {
        if (!TryGetAdminId(out var adminId)) return Unauthorized();
        return Ok(await commands.UpdateStatusAsync(adminId, reviewId, dto, cancellationToken));
    }

    private bool TryGetAdminId(out Guid userId) =>
        Guid.TryParse(User.FindFirst("sub")?.Value, out userId) && userId != Guid.Empty;
}
