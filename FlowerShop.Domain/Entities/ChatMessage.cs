using FlowerShop.Domain.Common;

namespace FlowerShop.Domain.Entities;

// Each customer has one conversation with the shop, so the customer identifies the conversation.
public class ChatMessage : BaseEntity
{
    public Guid CustomerId { get; set; }

    // The administrator who answered. Empty when the customer wrote the message.
    public Guid? AdminId { get; set; }

    public string Content { get; set; } = string.Empty;

    // When the other side read it
    public DateTime? ReadAt { get; set; }

    public User Customer { get; set; } = null!;
}
