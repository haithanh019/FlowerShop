using System.Net.Http.Json;
using FlowerShop.Domain.Interfaces;

namespace FlowerShop.Infrastructure.Telegram;

// The bot token is part of the address. IHttpClientFactory logs addresses, so this class has its own client.
public sealed class TelegramNotifier(TelegramSettings settings, HttpMessageHandler? handler = null) : IShopNotifier, IDisposable
{
    private readonly HttpClient client = new(handler ?? new SocketsHttpHandler
    {
        PooledConnectionLifetime = TimeSpan.FromMinutes(5),
        // No trace headers and no redirects to other hosts with the token.
        ActivityHeadersPropagator = null,
        AllowAutoRedirect = false
    }) { Timeout = TimeSpan.FromSeconds(10) };

    public async Task SendAsync(string text, CancellationToken cancellationToken = default)
    {
        using var response = await client.PostAsJsonAsync(
            $"https://api.telegram.org/bot{settings.BotToken}/sendMessage",
            new { chat_id = settings.ChatId, text, link_preview_options = new { is_disabled = true } },
            cancellationToken);
        response.EnsureSuccessStatusCode();
    }

    public void Dispose() => client.Dispose();
}
