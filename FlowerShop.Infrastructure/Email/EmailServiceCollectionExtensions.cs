using FlowerShop.Domain.Interfaces;
using Microsoft.Extensions.DependencyInjection;

namespace FlowerShop.Infrastructure.Email;

public static class EmailServiceCollectionExtensions
{
    public static IServiceCollection AddEmail(this IServiceCollection services, EmailSettings settings)
        => services.AddSingleton(settings).AddSingleton<IEmailSender, SmtpEmailSender>();
}
