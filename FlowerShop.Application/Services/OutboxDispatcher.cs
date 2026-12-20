using FlowerShop.Application.Common.Messaging;
using FlowerShop.Application.Interfaces.Services;
using FlowerShop.Domain.Common;
using FlowerShop.Domain.Entities;
using FlowerShop.Domain.Enums;
using FlowerShop.Domain.Interfaces;
using FlowerShop.Domain.Interfaces.Repositories;
using FlowerShop.Domain.Policies;
using Microsoft.Extensions.Logging;

namespace FlowerShop.Application.Services;

public sealed class OutboxDispatcher(
    IOutboxRepository outbox,
    IAdminOrderReadRepository orders,
    IGenericRepository<User> users,
    IGenericRepository<Product> products,
    IAccountTokenRepository accountTokens,
    TimeProvider timeProvider,
    ILogger<OutboxDispatcher> logger,
    IEmailSender? emailSender = null,
    IShopNotifier? shopNotifier = null,
    ShopSite? site = null) : IOutboxDispatcher
{
    private const int MailsPerRun = 20;

    // Telegram accepts 20 messages a minute in a group. A run starts every 10 seconds.
    private const int NoticesPerRun = 3;
    private static readonly ILookup<bool, OutboxMessageKind> Kinds =
        Enum.GetValues<OutboxMessageKind>().ToLookup(x => x >= OutboxMessageKind.ShopOrderPlaced);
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
        if (site is null) return;
        await outbox.ExpireAsync(Now - MaxAge, cancellationToken);
        // Messages of a channel wait until the host has configured it.
        if (shopNotifier is not null)
            await SendDueAsync(Kinds[true], NoticesPerRun, x => SendNoticeAsync(x, shopNotifier, site, cancellationToken), cancellationToken);
        if (emailSender is not null)
            await SendDueAsync(Kinds[false], MailsPerRun, x => SendMailAsync(x, emailSender, site, cancellationToken), cancellationToken);
    }

    private async Task SendDueAsync(IEnumerable<OutboxMessageKind> kinds, int take, Func<OutboxMessage, Task> send,
        CancellationToken cancellationToken)
    {
        foreach (var message in await outbox.GetDueAsync(kinds.ToArray(), Now, take, cancellationToken))
        {
            var isLast = message.Attempts >= Delays.Length;
            // The shortest delay is longer than one send, so nobody else takes the message meanwhile.
            if (!await outbox.TryClaimAsync(message, Now + Delays[Math.Min(message.Attempts, Delays.Length - 1)], cancellationToken))
                continue;
            try
            {
                await send(message);
                await outbox.FinishAsync(message.Id, OutboxMessageStatus.Sent, Now, null, cancellationToken);
            }
            catch (Exception ex) when (!cancellationToken.IsCancellationRequested)
            {
                // Server answers can repeat the address, so only the kind of error is kept.
                var rejected = ex is MessageRejectedException;
                var error = ex switch
                {
                    MessageRejectedException => ex.Message,
                    HttpRequestException { StatusCode: { } status } => $"HTTP_{(int)status}",
                    _ => ex.GetType().Name
                };
                logger.LogWarning("Message {MessageId} ({Kind}) was not sent: {Error}", message.Id, message.Kind, error);
                await outbox.FinishAsync(message.Id,
                    rejected || isLast ? OutboxMessageStatus.Failed : OutboxMessageStatus.Pending, null, error, cancellationToken);
            }
        }
    }

    private async Task SendNoticeAsync(
        OutboxMessage message, IShopNotifier notifier, ShopSite shopSite, CancellationToken cancellationToken)
    {
        if (message.Kind == OutboxMessageKind.ShopLowStock)
        {
            var product = await products.GetByIdAsync(message.SubjectId, cancellationToken: cancellationToken) ?? throw NotFound();
            // Filled up again in the meantime.
            if (product.StockQuantity > StockPolicy.LowQuantity) return;
            await notifier.SendAsync(ShopNotices.ForLowStock(product, shopSite), cancellationToken);
            return;
        }
        var order = await orders.GetByIdAsync(message.SubjectId, cancellationToken) ?? throw NotFound();
        await notifier.SendAsync(ShopNotices.ForOrder(message.Kind, order, shopSite), cancellationToken);
    }

    private async Task SendMailAsync(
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
