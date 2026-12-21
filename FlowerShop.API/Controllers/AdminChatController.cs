using FlowerShop.API.RateLimiting;
using FlowerShop.Application.DTOs.Chat;
using FlowerShop.Application.Interfaces.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace FlowerShop.API.Controllers;

// Every conversation, for the shop
[ApiController]
[Route("api/admin/chat")]
[Authorize(Roles = "Admin")]
[ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
[ProducesResponseType(StatusCodes.Status400BadRequest)]
[ProducesResponseType(StatusCodes.Status401Unauthorized)]
[ProducesResponseType(StatusCodes.Status403Forbidden)]
public sealed class AdminChatController(IChatService chat) : ControllerBase
{
    [HttpGet("conversations")]
    [ProducesResponseType(typeof(ChatPageDto<ChatConversationDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetConversations([FromQuery] Guid? customerId = null,
        [FromQuery] int page = 1, [FromQuery] int pageSize = 20, CancellationToken cancellationToken = default)
        => Ok(await chat.GetConversationsAsync(customerId, page, pageSize, cancellationToken));

    [HttpGet("conversations/{customerId:guid}/messages")]
    [ProducesResponseType(typeof(ChatPageDto<ChatMessageDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetMessages([FromRoute] Guid customerId, [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20, CancellationToken cancellationToken = default)
        => Ok(await chat.GetMessagesAsync(customerId, page, pageSize, cancellationToken));

    [HttpPost("conversations/{customerId:guid}/messages")]
    [EnableRateLimiting(RateLimitingExtensions.ChatSend)]
    [ProducesResponseType(typeof(ChatMessageDto), StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status429TooManyRequests)]
    public async Task<IActionResult> Send([FromRoute] Guid customerId, [FromBody] SendChatMessageDto dto,
        CancellationToken cancellationToken)
        => StatusCode(StatusCodes.Status201Created, await chat.SendAsync(
            customerId, Guid.Parse(User.FindFirst("sub")!.Value), dto, cancellationToken));

    [HttpPatch("conversations/{customerId:guid}/read")]
    [ProducesResponseType(typeof(ChatReadResultDto), StatusCodes.Status200OK)]
    public async Task<IActionResult> MarkRead([FromRoute] Guid customerId, CancellationToken cancellationToken)
        => Ok(await chat.MarkReadAsync(customerId, readByShop: true, cancellationToken));

    [HttpGet("unread")]
    [ProducesResponseType(typeof(ChatUnreadDto), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetUnread(CancellationToken cancellationToken)
        => Ok(await chat.GetUnreadAsync(null, cancellationToken));

    [HttpGet("events")]
    [EnableRateLimiting(RateLimitingExtensions.ChatEvents)]
    public IResult Events() => ChatEventStream.Open(HttpContext, null);
}
