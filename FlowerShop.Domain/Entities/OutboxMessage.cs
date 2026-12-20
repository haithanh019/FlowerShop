using FlowerShop.Domain.Common;
using FlowerShop.Domain.Enums;

namespace FlowerShop.Domain.Entities;

// A message to send after the transaction that caused it. The text is written when it is sent,
// so this table holds no names, addresses or secrets.
public class OutboxMessage : BaseEntity
{
    public static OutboxMessage Create(OutboxMessageKind kind, Guid subjectId, DateTime nowUtc) => new()
    {
        Kind = kind,
        SubjectId = subjectId,
        CreatedAt = nowUtc,
        NextAttemptAt = nowUtc
    };

    public OutboxMessageKind Kind { get; set; }

    // What the message is about, an order, a user or a product. Not a foreign key: the queue must never
    // block a change of other data.
    public Guid SubjectId { get; set; }

    public OutboxMessageStatus Status { get; set; } = OutboxMessageStatus.Pending;
    public int Attempts { get; set; }
    public DateTime NextAttemptAt { get; set; }
    public DateTime? SentAt { get; set; }

    // A short reason without message content.
    public string? LastError { get; set; }
}
