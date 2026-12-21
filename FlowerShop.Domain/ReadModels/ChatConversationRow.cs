using FlowerShop.Domain.Entities;

namespace FlowerShop.Domain.ReadModels;

// Read model only: not an entity and not registered in the EF model.
public sealed class ChatConversationRow
{
    public User Customer { get; init; } = null!;
    public ChatMessage LastMessage { get; init; } = null!;
    public int UnreadCount { get; init; }
}
