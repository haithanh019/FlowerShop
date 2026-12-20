using FlowerShop.Domain.Entities;
using FlowerShop.Domain.Enums;
using FlowerShop.Domain.Interfaces.Repositories;
using FlowerShop.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace FlowerShop.Infrastructure.Repositories;

public sealed class OutboxRepository(FlowerShopDbContext db) : IOutboxRepository
{
    public async Task<IReadOnlyList<DateTime>> GetCreationTimesAsync(
        OutboxMessageKind kind, Guid subjectId, DateTime sinceUtc, CancellationToken cancellationToken = default)
        => await db.OutboxMessages.AsNoTracking()
            .Where(x => x.Kind == kind && x.SubjectId == subjectId && x.CreatedAt > sinceUtc)
            .Select(x => x.CreatedAt)
            .ToListAsync(cancellationToken);

    public Task ExpireAsync(DateTime createdBeforeUtc, CancellationToken cancellationToken = default)
        => db.OutboxMessages
            .Where(x => x.Status == OutboxMessageStatus.Pending && x.CreatedAt < createdBeforeUtc)
            .ExecuteUpdateAsync(p => p
                .SetProperty(x => x.Status, OutboxMessageStatus.Failed)
                .SetProperty(x => x.LastError, x => x.LastError ?? "EXPIRED"), cancellationToken);

    public async Task<IReadOnlyList<OutboxMessage>> GetDueAsync(
        IReadOnlyCollection<OutboxMessageKind> kinds, DateTime nowUtc, int take, CancellationToken cancellationToken = default)
        => await db.OutboxMessages.AsNoTracking()
            .Where(x => x.Status == OutboxMessageStatus.Pending && x.NextAttemptAt <= nowUtc && kinds.Contains(x.Kind))
            .OrderBy(x => x.NextAttemptAt).ThenBy(x => x.Id)
            .Take(take)
            .ToListAsync(cancellationToken);

    public async Task<bool> TryClaimAsync(
        OutboxMessage message, DateTime nextAttemptUtc, CancellationToken cancellationToken = default)
        => await db.OutboxMessages
            .Where(x => x.Id == message.Id && x.Status == OutboxMessageStatus.Pending && x.Attempts == message.Attempts)
            .ExecuteUpdateAsync(p => p
                .SetProperty(x => x.Attempts, x => x.Attempts + 1)
                .SetProperty(x => x.NextAttemptAt, nextAttemptUtc), cancellationToken) == 1;

    public Task FinishAsync(Guid id, OutboxMessageStatus status, DateTime? sentAtUtc, string? error,
        CancellationToken cancellationToken = default)
        => db.OutboxMessages.Where(x => x.Id == id).ExecuteUpdateAsync(p => p
            .SetProperty(x => x.Status, status)
            .SetProperty(x => x.SentAt, sentAtUtc)
            .SetProperty(x => x.LastError, error), cancellationToken);
}
