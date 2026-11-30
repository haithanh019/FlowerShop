using FlowerShop.Application.DTOs.Reviews;
using FlowerShop.Application.Interfaces.Queries;
using FlowerShop.Application.Interfaces.Services;
using FlowerShop.Domain.Enums;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace FlowerShop.API.Controllers;

[ApiController]
[Route("api/reviews")]
[Authorize(Roles = "Customer")]
[ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
[ProducesResponseType(StatusCodes.Status400BadRequest)]
[ProducesResponseType(StatusCodes.Status401Unauthorized)]
[ProducesResponseType(StatusCodes.Status403Forbidden)]
public sealed class ReviewsController(IReviewQueryService queries, IReviewService commands) : ControllerBase
{
    [HttpGet("me")]
    [ProducesResponseType(typeof(ReviewPageDto<CustomerReviewDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetMyPage([FromQuery] ReviewStatus? status = null,
        [FromQuery] int page = 1, [FromQuery] int pageSize = 10,
        CancellationToken cancellationToken = default)
    {
        if (!TryGetUserId(out var userId)) return Unauthorized();
        return Ok(await queries.GetMyPageAsync(userId, status, page, pageSize, cancellationToken));
    }

    [HttpGet("eligible-items")]
    [ProducesResponseType(typeof(ReviewPageDto<EligibleReviewItemDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetEligibleItems([FromQuery] int page = 1,
        [FromQuery] int pageSize = 10, CancellationToken cancellationToken = default)
    {
        if (!TryGetUserId(out var userId)) return Unauthorized();
        return Ok(await queries.GetEligibleItemsAsync(userId, page, pageSize, cancellationToken));
    }

    [HttpPost]
    [ProducesResponseType(typeof(CustomerReviewDto), StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> Create([FromBody] CreateReviewDto dto,
        CancellationToken cancellationToken)
    {
        if (!TryGetUserId(out var userId)) return Unauthorized();
        var created = await commands.CreateAsync(userId, dto, cancellationToken);
        // No single-review GET route in the nine-endpoint contract; return the created representation.
        return StatusCode(StatusCodes.Status201Created, created);
    }

    [HttpPut("{reviewId:guid}")]
    [ProducesResponseType(typeof(CustomerReviewDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> Update([FromRoute] Guid reviewId,
        [FromBody] UpdateReviewDto dto, CancellationToken cancellationToken)
    {
        if (!TryGetUserId(out var userId)) return Unauthorized();
        return Ok(await commands.UpdateAsync(userId, reviewId, dto, cancellationToken));
    }

    [HttpDelete("{reviewId:guid}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> Delete([FromRoute] Guid reviewId,
        CancellationToken cancellationToken)
    {
        if (!TryGetUserId(out var userId)) return Unauthorized();
        await commands.DeleteAsync(userId, reviewId, cancellationToken);
        return NoContent();
    }

    private bool TryGetUserId(out Guid userId) =>
        Guid.TryParse(User.FindFirst("sub")?.Value, out userId) && userId != Guid.Empty;
}
