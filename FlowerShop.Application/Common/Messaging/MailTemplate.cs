using System.Globalization;
using System.Net;
using System.Text;
using FlowerShop.Domain.Interfaces;

namespace FlowerShop.Application.Common.Messaging;

// One layout for all mails: a title, paragraphs, optional rows and one link, as text and as HTML.
// Everything is encoded here, so callers pass plain text.
internal static class MailTemplate
{
    internal const string ShopName = "Chi Uôn";

    private static readonly NumberFormatInfo Vnd = new() { NumberGroupSeparator = ".", NumberDecimalSeparator = "," };
    internal static readonly TimeSpan VietnamOffset = TimeSpan.FromHours(7);

    internal static string Money(decimal amount) => amount.ToString("#,0.##", Vnd) + " ₫";

    internal static string Time(DateTime utc) => (DateTime.SpecifyKind(utc, DateTimeKind.Unspecified) + VietnamOffset)
        .ToString("HH:mm dd/MM/yyyy", CultureInfo.InvariantCulture);

    internal static EmailMessage Create(string to, string name, string title, IReadOnlyList<string> paragraphs,
        IReadOnlyList<(string Label, string Value)> rows, string linkText, string link)
    {
        static string E(string value) => WebUtility.HtmlEncode(value);
        var text = new StringBuilder().AppendLine($"Chào {name},").AppendLine();
        foreach (var paragraph in paragraphs) text.AppendLine(paragraph).AppendLine();
        foreach (var (label, value) in rows) text.AppendLine($"{label}: {value}");
        if (rows.Count > 0) text.AppendLine();
        text.AppendLine($"{linkText}: {link}").AppendLine().AppendLine(ShopName);

        var html = new StringBuilder();
        foreach (var paragraph in paragraphs)
            html.Append($"""<p style="margin:0 0 16px">{E(paragraph)}</p>""");
        if (rows.Count > 0)
        {
            html.Append("""<table role="presentation" width="100%" style="border-collapse:collapse;margin:0 0 20px">""");
            foreach (var (label, value) in rows)
                html.Append($"""<tr><td style="padding:8px 0;border-top:1px solid #d5e6ee">{E(label)}</td><td align="right" style="padding:8px 0;border-top:1px solid #d5e6ee">{E(value)}</td></tr>""");
            html.Append("</table>");
        }

        return new EmailMessage(to, name, title, text.ToString(), $"""
            <!doctype html>
            <html lang="vi"><head><meta charset="utf-8"><title>{E(title)}</title></head>
            <body style="margin:0;padding:24px;background:#f3fafd;font-family:Arial,sans-serif;font-size:15px;line-height:1.5;color:#33241c">
            <div style="max-width:560px;margin:0 auto;padding:24px;background:#ffffff;border:1px solid #d5e6ee;border-radius:12px">
            <p style="margin:0 0 16px;font-size:20px;font-weight:bold;color:#1f6a8c">{ShopName}</p>
            <h1 style="margin:0 0 16px;font-size:20px">{E(title)}</h1>
            <p style="margin:0 0 16px">Chào {E(name)},</p>
            {html}
            <p style="margin:0"><a href="{E(link)}" style="display:inline-block;padding:12px 20px;background:#1f6a8c;color:#ffffff;text-decoration:none;border-radius:8px">{E(linkText)}</a></p>
            </div></body></html>
            """);
    }
}
