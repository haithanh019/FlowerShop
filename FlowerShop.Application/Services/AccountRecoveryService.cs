using System.ComponentModel.DataAnnotations;
using FlowerShop.Application.Common.Exceptions;
using FlowerShop.Application.Common.Messaging;
using FlowerShop.Application.DTOs.Auth;
using FlowerShop.Application.Interfaces.Services;
using FlowerShop.Domain.Entities;
using FlowerShop.Domain.Enums;
using FlowerShop.Domain.Interfaces;
using FlowerShop.Domain.Interfaces.Repositories;
using Microsoft.AspNetCore.Identity;

namespace FlowerShop.Application.Services;

public sealed class AccountRecoveryService(
    IGenericRepository<User> users,
    IAccountTokenRepository tokens,
    IOutboxRepository outbox,
    IUnitOfWork unitOfWork,
    IPasswordHasher<User> passwordHasher,
    TimeProvider timeProvider) : IAccountRecoveryService
{
    // Nobody can flood a mailbox: one mail a minute and five an hour for each account.
    private const int MailsPerHour = 5;

    private DateTime Now => timeProvider.GetUtcNow().UtcDateTime;

    public async Task RequestPasswordResetAsync(ForgotPasswordDto dto, CancellationToken cancellationToken = default)
    {
        Validate(dto);
        var email = AuthService.NormalizeEmail(dto.Email);
        var user = await users.GetByAsync(x => x.Email == email && x.IsActive, cancellationToken: cancellationToken);
        if (user is not null)
            await TryQueueAsync(OutboxMessageKind.PasswordReset, user.Id, cancellationToken);
    }

    public async Task ResendEmailVerificationAsync(Guid userId, CancellationToken cancellationToken = default)
    {
        var user = await users.GetByIdAsync(userId, cancellationToken: cancellationToken)
            ?? throw new BusinessException(BusinessErrorType.NotFound, "USER_NOT_FOUND");
        if (user.IsEmailVerified)
            throw new BusinessException(BusinessErrorType.Conflict, "EMAIL_ALREADY_VERIFIED");
        if (!await TryQueueAsync(OutboxMessageKind.EmailVerification, userId, cancellationToken))
            throw new BusinessException(BusinessErrorType.Conflict, "EMAIL_RECENTLY_SENT");
    }

    public Task ResetPasswordAsync(ResetPasswordDto dto, CancellationToken cancellationToken = default)
        => UseCodeAsync(dto, AccountTokenPurpose.ResetPassword, user =>
        {
            user.PasswordHash = passwordHasher.HashPassword(user, dto.Password);
            user.SessionVersion++;
            // The code came from this mailbox.
            user.IsEmailVerified = true;
        }, cancellationToken);

    public Task VerifyEmailAsync(VerifyEmailDto dto, CancellationToken cancellationToken = default)
        => UseCodeAsync(dto, AccountTokenPurpose.VerifyEmail, user => user.IsEmailVerified = true, cancellationToken);

    private async Task UseCodeAsync(VerifyEmailDto dto, AccountTokenPurpose purpose, Action<User> change,
        CancellationToken cancellationToken)
    {
        Validate(dto);
        await unitOfWork.ExecuteInTransactionAsync(async ct =>
        {
            var user = await tokens.TryConsumeAsync(purpose, AccountCode.Hash(dto.Code), Now, ct) is { } userId
                ? await users.GetByIdAsync(userId, trackChanges: true, ct) : null;
            if (user is not { IsActive: true })
                throw new BusinessException(BusinessErrorType.Conflict, "ACCOUNT_CODE_INVALID");
            change(user);
            user.UpdatedAt = Now;
            return true;
        }, cancellationToken);
    }

    private Task<bool> TryQueueAsync(OutboxMessageKind kind, Guid userId, CancellationToken cancellationToken)
        => unitOfWork.ExecuteInLockedTransactionAsync($"flower-shop:account-mail:{userId:N}", async ct =>
        {
            var now = Now;
            var recent = await outbox.GetCreationTimesAsync(kind, userId, now.AddHours(-1), ct);
            if (recent.Count >= MailsPerHour || recent.Any(x => x > now.AddMinutes(-1))) return false;
            await unitOfWork.GetRepository<OutboxMessage>().AddAsync(new OutboxMessage
            {
                Kind = kind, SubjectId = userId, CreatedAt = now, NextAttemptAt = now
            }, ct);
            return true;
        }, cancellationToken);

    private static void Validate(object dto)
    {
        ArgumentNullException.ThrowIfNull(dto);
        Validator.ValidateObject(dto, new ValidationContext(dto), validateAllProperties: true);
    }
}
