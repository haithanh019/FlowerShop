using FlowerShop.Application.DTOs.Reviews;
using FlowerShop.Application.Interfaces.Queries;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace FlowerShop.API.Controllers;

[ApiController]
[Route("api/products/{productId:guid}/reviews")]
[AllowAnonymous]
[ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
[ProducesResponseType(StatusCodes.Status400BadRequest)]
[ProducesResponseType(StatusCodes.Status404NotFound)]
public sealed class ProductReviewsController(IReviewQueryService queries) : ControllerBase
{
    [HttpGet]
    [ProducesResponseType(typeof(ReviewPageDto<ReviewDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetPage([FromRoute] Guid productId,
        [FromQuery] int? rating = null, [FromQuery] int page = 1,
        [FromQuery] int pageSize = 10, CancellationToken cancellationToken = default)
        => Ok(await queries.GetPublicPageAsync(productId, rating, page, pageSize, cancellationToken));

    [HttpGet("summary")]
    [ProducesResponseType(typeof(ProductReviewSummaryDto), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetSummary([FromRoute] Guid productId,
        CancellationToken cancellationToken)
        => Ok(await queries.GetPublicSummaryAsync(productId, cancellationToken));
}
