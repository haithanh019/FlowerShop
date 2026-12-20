using FlowerShop.Domain.Common;
using FlowerShop.Domain.Enums;

namespace FlowerShop.Domain.Entities;

// A message to send after the transaction that caused it. The text is written when it is sent,
// so this table holds no names, addresses or secrets.
public class OutboxMessage : BaseEntity
{
    public OutboxMessageKind Kind { get; set; }

    // What the message is about, for example an order. Not a foreign key: the queue must never
    // block a change of other data.
    public Guid SubjectId { get; set; }

    public OutboxMessageStatus Status { get; set; } = OutboxMessageStatus.Pending;
    public int Attempts { get; set; }
    public DateTime NextAttemptAt { get; set; }
    public DateTime? SentAt { get; set; }

    // A short reason without message content.
    public string? LastError { get; set; }
}
