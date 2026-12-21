using FlowerShop.API.RateLimiting;
using FlowerShop.Application.DTOs.Chat;
using FlowerShop.Application.Interfaces.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace FlowerShop.API.Controllers;

// The customer's own conversation with the shop
[ApiController]
[Route("api/chat")]
[Authorize(Roles = "Customer")]
[ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
[ProducesResponseType(StatusCodes.Status400BadRequest)]
[ProducesResponseType(StatusCodes.Status401Unauthorized)]
[ProducesResponseType(StatusCodes.Status403Forbidden)]
public sealed class ChatController(IChatService chat) : ControllerBase
{
    // The token check guarantees exactly one valid subject.
    private Guid UserId => Guid.Parse(User.FindFirst("sub")!.Value);

    [HttpGet("messages")]
    [ProducesResponseType(typeof(ChatPageDto<ChatMessageDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetMessages([FromQuery] int page = 1, [FromQuery] int pageSize = 20,
        CancellationToken cancellationToken = default)
        => Ok(await chat.GetMessagesAsync(UserId, page, pageSize, cancellationToken));

    [HttpPost("messages")]
    [EnableRateLimiting(RateLimitingExtensions.ChatSend)]
    [ProducesResponseType(typeof(ChatMessageDto), StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status429TooManyRequests)]
    public async Task<IActionResult> Send([FromBody] SendChatMessageDto dto, CancellationToken cancellationToken)
        => StatusCode(StatusCodes.Status201Created, await chat.SendAsync(UserId, null, dto, cancellationToken));

    [HttpPatch("read")]
    [ProducesResponseType(typeof(ChatReadResultDto), StatusCodes.Status200OK)]
    public async Task<IActionResult> MarkRead(CancellationToken cancellationToken)
        => Ok(await chat.MarkReadAsync(UserId, readByShop: false, cancellationToken));

    [HttpGet("unread")]
    [ProducesResponseType(typeof(ChatUnreadDto), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetUnread(CancellationToken cancellationToken)
        => Ok(await chat.GetUnreadAsync(UserId, cancellationToken));

    [HttpGet("events")]
    [EnableRateLimiting(RateLimitingExtensions.ChatEvents)]
    public IResult Events() => ChatEventStream.Open(HttpContext, UserId);
}
