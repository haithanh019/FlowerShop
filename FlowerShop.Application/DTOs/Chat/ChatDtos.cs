namespace FlowerShop.Application.DTOs.Chat;

public sealed record ChatMessageDto(
    Guid MessageId,
    bool FromShop,
    string Content,
    bool IsRead,
    DateTime CreatedAtUtc);

public sealed record ChatPageDto<T>(
    IReadOnlyList<T> Items,
    int Page,
    int PageSize,
    int TotalCount,
    int TotalPages);

public sealed record ChatConversationDto(
    Guid CustomerId,
    string CustomerName,
    string CustomerEmail,
    ChatMessageDto LastMessage,
    int UnreadCount);

// LatestMessage is the newest unread message; the customer is the owner of its conversation.
public sealed record ChatUnreadDto(
    int MessageCount,
    int CustomerCount,
    Guid? CustomerId,
    string? CustomerName,
    ChatMessageDto? LatestMessage);

public sealed record ChatReadResultDto(int MarkedCount);
