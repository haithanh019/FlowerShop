using FlowerShop.Application.Common.Messaging;
using FlowerShop.Application.Interfaces.Services;
using FlowerShop.Domain.Common;
using FlowerShop.Domain.Entities;
using FlowerShop.Domain.Enums;
using FlowerShop.Domain.Interfaces;
using FlowerShop.Domain.Interfaces.Repositories;
using Microsoft.Extensions.Logging;

namespace FlowerShop.Application.Services;

public sealed class OutboxDispatcher(
    IOutboxRepository outbox,
    IAdminOrderReadRepository orders,
    IGenericRepository<User> users,
    IAccountTokenRepository accountTokens,
    TimeProvider timeProvider,
    ILogger<OutboxDispatcher> logger,
    IEmailSender? emailSender = null,
    ShopSite? site = null) : IOutboxDispatcher
{
    private const int BatchSize = 20;
    private static readonly TimeSpan MaxAge = TimeSpan.FromDays(2);

    // The wait after each failed attempt. After the last one the message is given up.
    private static readonly TimeSpan[] Delays =
    [
        TimeSpan.FromMinutes(2), TimeSpan.FromMinutes(5), TimeSpan.FromMinutes(15), TimeSpan.FromHours(1),
        TimeSpan.FromHours(3), TimeSpan.FromHours(6), TimeSpan.FromHours(12)
    ];

    private DateTime Now => timeProvider.GetUtcNow().UtcDateTime;

    public async Task RunAsync(CancellationToken cancellationToken = default)
    {
        // Messages wait until the host has configured mail.
        if (emailSender is null || site is null) return;
        await outbox.ExpireAsync(Now - MaxAge, cancellationToken);
        foreach (var message in await outbox.GetDueAsync(Now, BatchSize, cancellationToken))
        {
            var isLast = message.Attempts >= Delays.Length;
            // The shortest delay is longer than one send, so nobody else takes the message meanwhile.
            if (!await outbox.TryClaimAsync(message, Now + Delays[Math.Min(message.Attempts, Delays.Length - 1)], cancellationToken))
                continue;
            try
            {
                await SendAsync(message, emailSender, site, cancellationToken);
                await outbox.FinishAsync(message.Id, OutboxMessageStatus.Sent, Now, null, cancellationToken);
            }
            catch (Exception ex) when (!cancellationToken.IsCancellationRequested)
            {
                // Server answers can repeat the address, so only the kind of error is kept.
                var rejected = ex is MessageRejectedException;
                var error = rejected ? ex.Message : ex.GetType().Name;
                logger.LogWarning("Message {MessageId} ({Kind}) was not sent: {Error}", message.Id, message.Kind, error);
                await outbox.FinishAsync(message.Id,
                    rejected || isLast ? OutboxMessageStatus.Failed : OutboxMessageStatus.Pending, null, error, cancellationToken);
            }
        }
    }

    private async Task SendAsync(
        OutboxMessage message, IEmailSender sender, ShopSite shopSite, CancellationToken cancellationToken)
    {
        if (message.Kind is OutboxMessageKind.PasswordReset or OutboxMessageKind.EmailVerification)
        {
            await SendAccountMailAsync(message, sender, shopSite, cancellationToken);
            return;
        }
        var order = await orders.GetByIdAsync(message.SubjectId, cancellationToken) ?? throw NotFound();
        await sender.SendAsync(OrderMails.Create(message.Kind, order, shopSite), cancellationToken);
    }

    private async Task SendAccountMailAsync(
        OutboxMessage message, IEmailSender sender, ShopSite shopSite, CancellationToken cancellationToken)
    {
        var user = await users.GetByIdAsync(message.SubjectId, cancellationToken: cancellationToken);
        if (user is not { IsActive: true }) throw NotFound();
        var purpose = message.Kind == OutboxMessageKind.PasswordReset
            ? AccountTokenPurpose.ResetPassword : AccountTokenPurpose.VerifyEmail;
        if (purpose == AccountTokenPurpose.VerifyEmail && user.IsEmailVerified) return;

        // The code is made here, so it exists only in the mail. The database keeps its hash.
        var (code, hash) = AccountCode.Create();
        await accountTokens.ReplaceAsync(user.Id, purpose, hash, Now + AccountCode.LifetimeOf(purpose), cancellationToken);
        await sender.SendAsync(AccountMails.Create(purpose, user, code, shopSite), cancellationToken);
    }

    private static MessageRejectedException NotFound() => new("SUBJECT_NOT_FOUND");
}
