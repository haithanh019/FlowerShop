using FlowerShop.Domain.Common;
using FlowerShop.Domain.Enums;

namespace FlowerShop.Domain.Entities;

public class Payment : BaseEntity
{
    // Foreign Key
    public Guid OrderId { get; set; }

    // Payment Information
    public PaymentMethod Method { get; set; }
    public PaymentStatus Status { get; set; }
        = PaymentStatus.Pending;

    public decimal Amount { get; set; }
    public string Currency { get; set; } = "VND";

    // External Transaction
    public string? ProviderTransactionId { get; set; }
    public string? FailureReason { get; set; }

    // Payment Time
    public DateTime? PaidAt { get; set; }

    // Online only: an unpaid order is kept until this time.
    public DateTime? ExpiresAt { get; set; }

    // Entered by an Admin after sending the money back by hand.
    public DateTime? RefundedAt { get; set; }
    public string? RefundReference { get; set; }

    // Navigation Properties
    public Order Order { get; set; } = null!;
    public ICollection<PaymentAttempt> Attempts { get; set; }
        = new List<PaymentAttempt>();
}
