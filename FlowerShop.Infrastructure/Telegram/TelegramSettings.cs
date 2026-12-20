namespace FlowerShop.Infrastructure.Telegram;

// Holds a secret: never log or serialize.
public sealed class TelegramSettings(string botToken, string chatId)
{
    public string BotToken { get; } = botToken;
    public string ChatId { get; } = chatId;
}
