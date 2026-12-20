namespace FlowerShop.Application.Interfaces.Services;

public interface IUserAccessService
{
    Task<bool> IsActiveWithRoleAsync(
        Guid userId,
        string role,
        CancellationToken cancellationToken = default);

    // Also false for a token from before the last password change.
    Task<bool> IsSessionValidAsync(
        Guid userId,
        string role,
        int sessionVersion,
        CancellationToken cancellationToken = default);
}