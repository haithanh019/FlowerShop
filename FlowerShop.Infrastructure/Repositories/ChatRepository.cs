using FlowerShop.Domain.Entities;
using FlowerShop.Domain.Interfaces.Repositories;
using FlowerShop.Domain.ReadModels;
using FlowerShop.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace FlowerShop.Infrastructure.Repositories;

public sealed class ChatRepository(FlowerShopDbContext db) : IChatRepository
{
    public async Task<(IReadOnlyList<ChatMessage> Rows, int TotalCount)> GetMessagesAsync(
        Guid customerId, int page, int pageSize, CancellationToken cancellationToken = default)
    {
        var query = db.ChatMessages.AsNoTracking().Where(x => x.CustomerId == customerId);
        var total = await query.CountAsync(cancellationToken);
        var rows = await NewestFirst(query)
            .Skip(checked((page - 1) * pageSize)).Take(pageSize).ToListAsync(cancellationToken);
        return (rows, total);
    }

    public async Task<(IReadOnlyList<ChatConversationRow> Rows, int TotalCount)> GetConversationsAsync(
        Guid? customerId, int page, int pageSize, CancellationToken cancellationToken = default)
    {
        var query = db.Users.AsNoTracking()
            .Where(user => db.ChatMessages.Any(x => x.CustomerId == user.Id));
        if (customerId.HasValue) query = query.Where(user => user.Id == customerId.Value);
        var total = await query.CountAsync(cancellationToken);
        var rows = await DeadlockRetry.RunAsync(() => query
            .OrderByDescending(user => db.ChatMessages
                .Where(x => x.CustomerId == user.Id).Max(x => x.CreatedAt))
            .ThenBy(user => user.Id)
            .Skip(checked((page - 1) * pageSize)).Take(pageSize)
            .Select(user => new ChatConversationRow
            {
                Customer = user,
                LastMessage = db.ChatMessages.Where(x => x.CustomerId == user.Id)
                    .OrderByDescending(x => x.CreatedAt).ThenByDescending(x => x.Id).First(),
                UnreadCount = db.ChatMessages.Count(x =>
                    x.CustomerId == user.Id && x.AdminId == null && x.ReadAt == null)
            })
            .ToListAsync(cancellationToken));
        return (rows, total);
    }

    public Task<(int MessageCount, int CustomerCount, ChatMessage? Latest)> GetUnreadAsync(
        Guid? customerId, CancellationToken cancellationToken = default)
        => DeadlockRetry.RunAsync(() => ReadUnreadAsync(customerId, cancellationToken));

    private async Task<(int MessageCount, int CustomerCount, ChatMessage? Latest)> ReadUnreadAsync(
        Guid? customerId, CancellationToken cancellationToken)
    {
        var query = db.ChatMessages.AsNoTracking().Where(x => x.ReadAt == null);
        query = customerId is null
            ? query.Where(x => x.AdminId == null)
            : query.Where(x => x.AdminId != null && x.CustomerId == customerId);
        var latest = await NewestFirst(query).Include(x => x.Customer).FirstOrDefaultAsync(cancellationToken);
        if (latest is null) return (0, 0, null);
        var customers = customerId is null
            ? await query.Select(x => x.CustomerId).Distinct().CountAsync(cancellationToken)
            : 1;
        return (await query.CountAsync(cancellationToken), customers, latest);
    }

    public Task<int> MarkReadAsync(Guid customerId, bool readByShop, DateTime nowUtc,
        CancellationToken cancellationToken = default)
        => DeadlockRetry.RunAsync(() => db.ChatMessages
            .Where(x => x.CustomerId == customerId && x.ReadAt == null && (x.AdminId == null) == readByShop)
            .ExecuteUpdateAsync(setters => setters
                .SetProperty(x => x.ReadAt, nowUtc)
                .SetProperty(x => x.UpdatedAt, nowUtc), cancellationToken));

    private static IQueryable<ChatMessage> NewestFirst(IQueryable<ChatMessage> query)
        => query.OrderByDescending(x => x.CreatedAt).ThenByDescending(x => x.Id);
}
