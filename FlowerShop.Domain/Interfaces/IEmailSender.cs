namespace FlowerShop.Domain.Interfaces;

public sealed record EmailMessage(string To, string ToName, string Subject, string Text, string Html);

public interface IEmailSender
{
    // Throws MessageRejectedException when trying again cannot help. Any other exception can be retried.
    Task SendAsync(EmailMessage message, CancellationToken cancellationToken = default);
}
