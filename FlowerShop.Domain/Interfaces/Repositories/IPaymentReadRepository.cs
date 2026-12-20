using FlowerShop.Domain.Entities;

namespace FlowerShop.Domain.Interfaces.Repositories;

public interface IPaymentReadRepository
{
    // Open links that nobody needs any more: the payment has ended or its time is over.
    // The payment is included. Links made after dueBeforeUtc may still be in creation.
    Task<IReadOnlyList<PaymentAttempt>> GetLinksToCloseAsync(
        DateTime dueBeforeUtc,
        CancellationToken cancellationToken = default);

    // Unpaid payments of orders that still hold their stock.
    Task<IReadOnlyList<Payment>> GetExpiredAsync(
        DateTime dueBeforeUtc,
        CancellationToken cancellationToken = default);
}
