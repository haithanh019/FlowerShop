using FlowerShop.Domain.Entities;
using FlowerShop.Domain.ReadModels;

namespace FlowerShop.Domain.Interfaces.Repositories;

public interface IChatRepository
{
    // Newest first
    Task<(IReadOnlyList<ChatMessage> Rows, int TotalCount)> GetMessagesAsync(
        Guid customerId, int page, int pageSize, CancellationToken cancellationToken = default);

    // The conversation with the newest message first, or only the one of the given customer
    Task<(IReadOnlyList<ChatConversationRow> Rows, int TotalCount)> GetConversationsAsync(
        Guid? customerId, int page, int pageSize, CancellationToken cancellationToken = default);

    // What the customer has not read, or what the shop has not read when no customer is given.
    // Latest includes its customer.
    Task<(int MessageCount, int CustomerCount, ChatMessage? Latest)> GetUnreadAsync(
        Guid? customerId, CancellationToken cancellationToken = default);

    // Marks what the other side wrote. Returns the number of changed rows.
    Task<int> MarkReadAsync(Guid customerId, bool readByShop, DateTime nowUtc,
        CancellationToken cancellationToken = default);
}
