using FlowerShop.Domain.Common;
using FlowerShop.Domain.Interfaces;
using MailKit.Net.Smtp;
using MailKit.Security;
using MimeKit;

namespace FlowerShop.Infrastructure.Email;

public sealed class SmtpEmailSender(EmailSettings settings) : IEmailSender
{
    private const string ShopName = "FlowerShop";
    private const int ImplicitTlsPort = 465;

    // Reserved names (RFC 2606). Sample accounts use them, and a mail there only bounces.
    private static readonly string[] ReservedEndings = [".example", ".invalid", ".test", ".localhost"];

    public async Task SendAsync(EmailMessage message, CancellationToken cancellationToken = default)
    {
        if (!MailboxAddress.TryParse(message.To, out var to) ||
            ReservedEndings.Any(x => to.Domain.EndsWith(x, StringComparison.OrdinalIgnoreCase)))
            throw new MessageRejectedException("ADDRESS_NOT_USABLE");
        to.Name = message.ToName;

        using var mail = new MimeMessage();
        mail.From.Add(new MailboxAddress(ShopName, settings.FromAddress));
        mail.To.Add(to);
        mail.Subject = message.Subject;
        mail.Body = new BodyBuilder { TextBody = message.Text, HtmlBody = message.Html }.ToMessageBody();

        using var client = new SmtpClient { Timeout = 20_000 };
        // The password never travels without TLS.
        await client.ConnectAsync(settings.Host, settings.Port,
            settings.Port == ImplicitTlsPort ? SecureSocketOptions.SslOnConnect : SecureSocketOptions.StartTls,
            cancellationToken);
        await client.AuthenticateAsync(settings.User, settings.Password, cancellationToken);
        try
        {
            await client.SendAsync(mail, cancellationToken);
        }
        catch (SmtpCommandException ex) when (
            ex.ErrorCode == SmtpErrorCode.RecipientNotAccepted && (int)ex.StatusCode >= 500)
        {
            throw new MessageRejectedException("RECIPIENT_REFUSED");
        }
        // The mail is accepted now. A failing goodbye must not send it again.
        try { await client.DisconnectAsync(true, cancellationToken); }
        catch (Exception ex) when (ex is not OperationCanceledException) { }
    }
}
