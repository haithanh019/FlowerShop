using FlowerShop.Application.DTOs.Auth;

namespace FlowerShop.Application.Interfaces.Services;

public interface IAccountRecoveryService
{
    // Never tells the caller whether the account exists or a mail was queued.
    Task RequestPasswordResetAsync(ForgotPasswordDto dto, CancellationToken cancellationToken = default);

    // Also ends all sessions of the account.
    Task ResetPasswordAsync(ResetPasswordDto dto, CancellationToken cancellationToken = default);

    Task VerifyEmailAsync(VerifyEmailDto dto, CancellationToken cancellationToken = default);

    Task ResendEmailVerificationAsync(Guid userId, CancellationToken cancellationToken = default);
}
