using FlowerShop.Domain.Entities;
using FlowerShop.Domain.Enums;
using FlowerShop.Domain.Interfaces.Repositories;
using FlowerShop.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace FlowerShop.Infrastructure.Repositories;

public sealed class AccountTokenRepository(FlowerShopDbContext db) : IAccountTokenRepository
{
    public async Task ReplaceAsync(Guid userId, AccountTokenPurpose purpose, byte[] tokenHash,
        DateTime expiresAtUtc, CancellationToken cancellationToken = default)
    {
        var updated = await db.AccountTokens
            .Where(x => x.UserId == userId && x.Purpose == purpose)
            .ExecuteUpdateAsync(p => p
                .SetProperty(x => x.TokenHash, tokenHash)
                .SetProperty(x => x.ExpiresAt, expiresAtUtc), cancellationToken);
        if (updated > 0) return;

        var token = new AccountToken { UserId = userId, Purpose = purpose, TokenHash = tokenHash, ExpiresAt = expiresAtUtc };
        db.Add(token);
        try { await db.SaveChangesAsync(cancellationToken); }
        finally { db.Entry(token).State = EntityState.Detached; }
    }

    public async Task<Guid?> TryConsumeAsync(AccountTokenPurpose purpose, byte[] tokenHash,
        DateTime nowUtc, CancellationToken cancellationToken = default)
    {
        var token = await db.AccountTokens.AsNoTracking().SingleOrDefaultAsync(
            x => x.Purpose == purpose && x.TokenHash == tokenHash && x.ExpiresAt > nowUtc, cancellationToken);
        // Of two requests with the same code, only one deletes the row.
        return token is not null && await db.AccountTokens
            .Where(x => x.Id == token.Id && x.TokenHash == tokenHash)
            .ExecuteDeleteAsync(cancellationToken) == 1 ? token.UserId : null;
    }
}
