using FlowerShop.Domain.Entities;
using FlowerShop.Domain.Enums;

namespace FlowerShop.Domain.Interfaces.Repositories;

public interface IOutboxRepository
{
    Task<IReadOnlyList<DateTime>> GetCreationTimesAsync(
        OutboxMessageKind kind,
        Guid subjectId,
        DateTime sinceUtc,
        CancellationToken cancellationToken = default);

    // Old news is worse than none: gives up messages that could not be sent for too long.
    Task ExpireAsync(
        DateTime createdBeforeUtc,
        CancellationToken cancellationToken = default);

    Task<IReadOnlyList<OutboxMessage>> GetDueAsync(
        IReadOnlyCollection<OutboxMessageKind> kinds,
        DateTime nowUtc,
        int take,
        CancellationToken cancellationToken = default);

    // Counts the attempt and hides the message until nextAttemptUtc. False when another worker
    // was faster. If this one stops halfway, the message is sent again after that time.
    Task<bool> TryClaimAsync(
        OutboxMessage message,
        DateTime nextAttemptUtc,
        CancellationToken cancellationToken = default);

    Task FinishAsync(
        Guid id,
        OutboxMessageStatus status,
        DateTime? sentAtUtc,
        string? error,
        CancellationToken cancellationToken = default);
}
