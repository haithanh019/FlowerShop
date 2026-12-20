using FlowerShop.API.Authentication;
using FlowerShop.API.BackgroundJobs;
using FlowerShop.API.Deployment;
using FlowerShop.API.ExceptionHandlers;
using FlowerShop.API.OData;
using FlowerShop.API.RateLimiting;
using FlowerShop.Application;
using FlowerShop.Application.Common.Messaging;
using FlowerShop.Application.Common.Payments;
using FlowerShop.Application.Common.Pricing;
using FlowerShop.Application.Interfaces.Services;
using FlowerShop.Infrastructure.Cloudinary;
using FlowerShop.Infrastructure.DependencyInjection;
using FlowerShop.Infrastructure.Email;
using FlowerShop.Infrastructure.Payments;
using FlowerShop.Infrastructure.Telegram;
using Microsoft.AspNetCore.Diagnostics.HealthChecks;
using Microsoft.AspNetCore.OData;
using Microsoft.Extensions.DependencyInjection.Extensions;

namespace FlowerShop.API;

public class Program
{
    public static void Main(string[] args)
    {
        var builder = WebApplication.CreateBuilder(args);
        // Testing and Development preserve local defaults. Staging/Production (and other
        // deployed environments) must have explicit, reviewed deployment configuration.
        var deployed = !builder.Environment.IsDevelopment() && !builder.Environment.IsEnvironment("Testing");
        var deployment = DeploymentSettings.Load(builder.Configuration, deployed);

        builder.Services.AddControllers().AddOData(options =>
        {
            options.Select().Filter().OrderBy().Count().SetMaxTop(100)
                .AddRouteComponents("odata/v1", EdmModelFactory.Create());
        });
        builder.Services.AddApiRateLimiting();
        builder.Services.AddProblemDetails();
        builder.Services.AddExceptionHandler<ApiExceptionHandler>();
        builder.Services.AddJwtAuthentication(builder.Configuration);
        builder.Services.Configure<CloudinarySettings>(builder.Configuration.GetSection("Cloudinary"));
        builder.Services.AddApplication();
        // Keep the Application default for existing tests and development. Explicit deployment
        // configuration replaces it without changing the Application dependency graph.
        if (deployment.VoucherRedemptionEnabled is bool enabled)
            builder.Services.Replace(ServiceDescriptor.Singleton(new CheckoutVoucherRollout(enabled)));
        if (deployment.Shipping is { } shipping)
            builder.Services.Replace(ServiceDescriptor.Singleton(shipping));
        builder.Services.AddInfrastructure(deployment.ConnectionString);
        if (deployment.PayOS is { } payOS)
        {
            builder.Services.AddPayOS(payOS);
            builder.Services.Replace(ServiceDescriptor.Singleton(
                new OnlinePaymentSettings(true, OnlinePaymentSettings.DefaultHoldTime)));
            builder.Services.AddHostedService(provider => new PeriodicWorker<IPaymentReconciliationService>(
                provider, TimeSpan.FromMinutes(1), (service, token) => service.RunAsync(token)));
        }
        if (deployment.Email is { } email)
            builder.Services.AddEmail(email);
        if (deployment.Telegram is { } telegram)
            builder.Services.AddTelegram(telegram);
        if (deployment.Email is not null || deployment.Telegram is not null)
            builder.Services.AddHostedService(provider => new PeriodicWorker<IOutboxDispatcher>(
                provider, TimeSpan.FromSeconds(10), (service, token) => service.RunAsync(token)));
        if (deployment.WebAppUrl is { } webAppUrl)
            builder.Services.AddSingleton(new ShopSite(webAppUrl));
        builder.Services.AddCors(options => options.AddPolicy(DeploymentSettings.CorsPolicyName, deployment.CreateCorsPolicy()));
        builder.Services.AddHealthChecks().AddCheck<DatabaseReadinessCheck>("database", tags: ["ready"], timeout: TimeSpan.FromSeconds(10));
        builder.Services.AddOpenApi();

        var app = builder.Build();
        app.UseExceptionHandler(new ExceptionHandlerOptions { AllowStatusCode404Response = true });
        if (app.Environment.IsDevelopment()) app.MapOpenApi();
        if (deployed) app.UseHsts();
        // Direct HTTPS hosting is the reviewed baseline. Forwarded headers require a trusted
        // proxy/network configuration; do not enable unrestricted forwarding here.
        app.UseHttpsRedirection();
        app.UseRouting();
        app.UseCors(DeploymentSettings.CorsPolicyName);
        app.UseRateLimiter();
        app.UseAuthentication();
        app.UseAuthorization();
        app.MapControllers();
        app.MapHealthChecks("/health/live", new HealthCheckOptions { Predicate = _ => false }).AllowAnonymous();
        app.MapHealthChecks("/health/ready", new HealthCheckOptions { Predicate = registration => registration.Tags.Contains("ready") }).AllowAnonymous();
        app.Run();
    }
}
