using FlowerShop.Domain.Enums;

namespace FlowerShop.Domain.Interfaces.Repositories;

public interface IAccountTokenRepository
{
    Task ReplaceAsync(
        Guid userId,
        AccountTokenPurpose purpose,
        byte[] tokenHash,
        DateTime expiresAtUtc,
        CancellationToken cancellationToken = default);

    // Returns the user and removes the code, or null when it is unknown, expired or used.
    // Call inside a transaction, so a later failure keeps the code.
    Task<Guid?> TryConsumeAsync(
        AccountTokenPurpose purpose,
        byte[] tokenHash,
        DateTime nowUtc,
        CancellationToken cancellationToken = default);
}
