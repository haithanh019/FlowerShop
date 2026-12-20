using FlowerShop.Domain.Interfaces;
using Microsoft.Extensions.DependencyInjection;

namespace FlowerShop.Infrastructure.Payments;

public static class PayOSServiceCollectionExtensions
{
    public static IServiceCollection AddPayOS(this IServiceCollection services, PayOSSettings settings)
    {
        services.AddSingleton(settings);
        return services.AddSingleton<IPaymentGateway, PayOSGateway>();
    }
}
