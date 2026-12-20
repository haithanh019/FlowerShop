using FlowerShop.Domain.Interfaces;
using Microsoft.Extensions.DependencyInjection;

namespace FlowerShop.Infrastructure.Telegram;

public static class TelegramServiceCollectionExtensions
{
    public static IServiceCollection AddTelegram(this IServiceCollection services, TelegramSettings settings)
        => services.AddSingleton<IShopNotifier>(_ => new TelegramNotifier(settings));
}
