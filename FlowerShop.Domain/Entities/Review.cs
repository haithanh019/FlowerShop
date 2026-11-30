using FlowerShop.Domain.Common;
using FlowerShop.Domain.Enums;

namespace FlowerShop.Domain.Entities;

public class Review : BaseEntity
{
    // Foreign Keys
    public Guid UserId { get; set; }
    public Guid ProductId { get; set; }
    public Guid OrderItemId { get; set; }

    // Review Information
    public int Rating { get; set; }
    public string? Comment { get; set; }
    public ReviewStatus Status { get; set; } = ReviewStatus.Published;

    // Latest moderation action, not a complete moderation history.
    public string? ModerationReason { get; set; }
    public DateTime? ModeratedAt { get; set; }
    public Guid? ModeratedByUserId { get; set; }

    // Navigation Properties
    public User User { get; set; } = null!;
    public Product Product { get; set; } = null!;
    public OrderItem OrderItem { get; set; } = null!;
    public User? ModeratedByUser { get; set; }
}
