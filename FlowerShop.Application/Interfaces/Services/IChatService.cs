using FlowerShop.Application.DTOs.Chat;

namespace FlowerShop.Application.Interfaces.Services;

// The caller has already proved who it is and which conversations it may open.
public interface IChatService
{
    Task<ChatPageDto<ChatMessageDto>> GetMessagesAsync(Guid customerId, int page, int pageSize,
        CancellationToken cancellationToken = default);

    Task<ChatPageDto<ChatConversationDto>> GetConversationsAsync(Guid? customerId, int page, int pageSize,
        CancellationToken cancellationToken = default);

    // Without a customer: what the shop has not read
    Task<ChatUnreadDto> GetUnreadAsync(Guid? customerId, CancellationToken cancellationToken = default);

    // Without an administrator: written by the customer
    Task<ChatMessageDto> SendAsync(Guid customerId, Guid? adminId, SendChatMessageDto dto,
        CancellationToken cancellationToken = default);

    Task<ChatReadResultDto> MarkReadAsync(Guid customerId, bool readByShop,
        CancellationToken cancellationToken = default);
}
