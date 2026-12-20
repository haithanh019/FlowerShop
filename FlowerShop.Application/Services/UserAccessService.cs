using FlowerShop.Application.Interfaces.Services;
using FlowerShop.Domain.Entities;
using FlowerShop.Domain.Interfaces.Repositories;

namespace FlowerShop.Application.Services;

public sealed class UserAccessService(
    IGenericRepository<User> users) : IUserAccessService
{
    public async Task<bool> IsActiveWithRoleAsync(
        Guid userId,
        string role,
        CancellationToken cancellationToken = default)
    {
        return await GetActiveAsync(userId, role, cancellationToken) is not null;
    }

    public async Task<bool> IsSessionValidAsync(
        Guid userId,
        string role,
        int sessionVersion,
        CancellationToken cancellationToken = default)
        => (await GetActiveAsync(userId, role, cancellationToken))?.SessionVersion == sessionVersion;

    private async Task<User?> GetActiveAsync(Guid userId, string role, CancellationToken cancellationToken)
    {
        var user = await users.GetByIdAsync(
            userId,
            cancellationToken: cancellationToken);

        return user is { IsActive: true } && user.Role.ToString() == role ? user : null;
    }
}
