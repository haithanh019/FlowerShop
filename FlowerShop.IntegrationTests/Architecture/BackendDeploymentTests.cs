using System.Net;
using FlowerShop.API.Deployment;
using FlowerShop.Application.Common.Pricing;
using FlowerShop.IntegrationTests.Helpers;
using Microsoft.AspNetCore.Cors.Infrastructure;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Diagnostics.HealthChecks;
using Xunit;

namespace FlowerShop.IntegrationTests.Architecture;

public sealed class BackendDeploymentTests
{
    [Fact]
    public void DevelopmentAndTesting_ShouldPreserveDefaultRolloutAndDenyUnconfiguredOrigins()
    {
        var config = new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string, string?>
        {
            ["ConnectionStrings:DefaultConnection"] = "Server=localhost;Database=FlowerShop_Test;Integrated Security=True;TrustServerCertificate=True"
        }).Build();
        var settings = DeploymentSettings.Load(config, deployed: false);
        Assert.Null(settings.VoucherRedemptionEnabled);
        Assert.Null(settings.Shipping);
        Assert.Null(settings.PayOS);
        Assert.Null(settings.Email);
        Assert.Null(settings.Telegram);
        var policy = settings.CreateCorsPolicy();
        Assert.False(policy.AllowAnyOrigin);
        Assert.False(policy.IsOriginAllowed("https://untrusted.example.invalid"));
        Assert.False(policy.SupportsCredentials);
    }

    [Fact]
    public void Deployment_ShouldUseExplicitRolloutAndExactHttpsOrigins()
    {
        var settings = DeploymentSettings.Load(Config(), deployed: true);
        Assert.False(settings.VoucherRedemptionEnabled);
        Assert.Equal(30000m, settings.Shipping!.Fee);
        Assert.Equal([new ShippingTier(500000m, 15000m), new ShippingTier(1000000m, 0m)], settings.Shipping.Tiers);
        Assert.Equal(new Uri("https://shop.example.invalid"), settings.PayOS?.WebAppUrl);
        Assert.Equal((587, "shop@example.invalid"), (settings.Email!.Port, settings.Email.FromAddress));
        var policy = settings.CreateCorsPolicy();
        Assert.True(policy.IsOriginAllowed("https://shop.example.invalid"));
        Assert.False(policy.IsOriginAllowed("https://shop.example.invalid.evil.invalid"));
        Assert.False(policy.IsOriginAllowed("http://shop.example.invalid"));
        Assert.False(policy.IsOriginAllowed("https://shop.example.invalid:444"));
        Assert.False(policy.AllowAnyOrigin);
        Assert.False(policy.AllowAnyHeader);
        Assert.False(policy.AllowAnyMethod);
        Assert.False(policy.SupportsCredentials);
        Assert.Contains("Authorization", policy.Headers);
        Assert.Contains("PATCH", policy.Methods);
        Assert.Contains("Location", policy.ExposedHeaders);
    }

    [Fact]
    public void Deployment_ShouldRequireMailButNotPayOSOrTelegram()
    {
        static IConfiguration Without(string section)
        {
            var config = Config();
            foreach (var item in config.GetSection(section).GetChildren().ToArray()) item.Value = "";
            return config;
        }
        Assert.Throws<InvalidOperationException>(() => DeploymentSettings.Load(Without("EmailSettings"), deployed: true));
        Assert.Null(DeploymentSettings.Load(Without("PayOS"), deployed: true).PayOS);
        Assert.Null(DeploymentSettings.Load(Without("Telegram"), deployed: true).Telegram);
    }

    [Theory]
    [InlineData("AllowedHosts", "*")]
    [InlineData("AllowedHosts", "")]
    [InlineData("Cors:AllowedOrigins:0", "*")]
    [InlineData("Cors:AllowedOrigins:0", "http://shop.example.invalid")]
    [InlineData("Cors:AllowedOrigins:0", "https://shop.example.invalid/path")]
    [InlineData("Checkout:VoucherRedemptionEnabled", null)]
    [InlineData("Checkout:VoucherRedemptionEnabled", "maybe")]
    [InlineData("PayOS:ChecksumKey", "")]
    [InlineData("PayOS:BaseUrl", "http://api.example.invalid")]
    [InlineData("EmailSettings:SmtpPass", null)]
    [InlineData("EmailSettings:SmtpPort", "0")]
    [InlineData("EmailSettings:SmtpUser", "not-an-address")]
    [InlineData("Telegram:ChatId", "")]
    [InlineData("Telegram:ChatId", "my group")]
    [InlineData("Telegram:BotToken", "1/../2")]
    [InlineData("Proxy:TrustedAddresses:0", null)]
    [InlineData("Proxy:TrustedAddresses:0", "0.0.0.0/0")]
    [InlineData("Proxy:TrustedAddresses:0", "shop.example.invalid")]
    [InlineData("WebApp:BaseUrl", null)]
    [InlineData("WebApp:BaseUrl", "http://shop.example.invalid")]
    [InlineData("WebApp:BaseUrl", "https://shop.example.invalid/orders")]
    [InlineData("Shipping:Fee", null)]
    [InlineData("Shipping:Province", " ")]
    [InlineData("Shipping:Fee", "30.000")]
    [InlineData("Shipping:Fee", "-1")]
    [InlineData("Shipping:Tiers:0:From", "0")]
    [InlineData("Shipping:Tiers:0:Fee", "30000")]
    [InlineData("Shipping:Tiers:1:From", "500000")]
    [InlineData("Shipping:Tiers:1:Fee", "")]
    [InlineData("Cloudinary:ApiSecret", "")]
    [InlineData("ConnectionStrings:DefaultConnection", "Server=localhost;Database=FlowerShop_Test;Integrated Security=True;Encrypt=True")]
    [InlineData("ConnectionStrings:DefaultConnection", "Server=localhost;Database=FlowerShop;Integrated Security=True;Encrypt=False")]
    [InlineData("ConnectionStrings:DefaultConnection", "Server=localhost;Database=FlowerShop;Integrated Security=True;Encrypt=True;TrustServerCertificate=True")]
    [InlineData("ConnectionStrings:DefaultConnection", "Server=localhost;Database=FlowerShop;Integrated Security=True;Encrypt=True;MultipleActiveResultSets=True")]
    public void Deployment_ShouldRejectUnsafeOrMissingConfiguration(string key, string? value)
    {
        Assert.Throws<InvalidOperationException>(() => DeploymentSettings.Load(Config(key, value), deployed: true));
    }

    [Fact]
    public async Task HealthEndpoints_ShouldBeAnonymousAndReportReadyWithoutExposingDetails()
    {
        using var factory = new TestApiFactory(Connection());
        using var client = factory.CreateClient(ClientOptions());
        using var live = await client.GetAsync("/health/live");
        using var ready = await client.GetAsync("/health/ready");
        Assert.Equal(HttpStatusCode.OK, live.StatusCode);
        Assert.Equal(HttpStatusCode.OK, ready.StatusCode);
        Assert.Equal("Healthy", await live.Content.ReadAsStringAsync());
        Assert.Equal("Healthy", await ready.Content.ReadAsStringAsync());
        Assert.True(ready.Headers.CacheControl?.NoStore == true);
        using var openapi = await client.GetAsync("/openapi/v1.json");
        Assert.Equal(HttpStatusCode.NotFound, openapi.StatusCode);
    }

    [Fact]
    public async Task UnhealthyReadinessCheck_ShouldReturn503WithoutAffectingLiveness()
    {
        using var factory = new TestApiFactory(Connection());
        using var modified = factory.WithWebHostBuilder(builder => builder.ConfigureTestServices(services =>
            services.AddHealthChecks().AddCheck("forced-unhealthy", () => HealthCheckResult.Unhealthy("Private test diagnostic"), tags: ["ready"])));
        using var client = modified.CreateClient(ClientOptions());
        using var live = await client.GetAsync("/health/live");
        using var ready = await client.GetAsync("/health/ready");
        Assert.Equal(HttpStatusCode.OK, live.StatusCode);
        Assert.Equal(HttpStatusCode.ServiceUnavailable, ready.StatusCode);
        Assert.Equal("Unhealthy", await ready.Content.ReadAsStringAsync());
    }

    [Fact]
    public async Task CorsPreflight_ShouldAllowOnlyConfiguredOriginBeforeAuthorization()
    {
        // Use the real middleware with a test-only policy; pure tests above validate config parsing.
        using var factory = new TestApiFactory(Connection());
        var policy = DeploymentSettings.Load(Config(), deployed: true).CreateCorsPolicy();
        using var modified = factory.WithWebHostBuilder(builder => builder.ConfigureTestServices(services =>
            services.PostConfigure<CorsOptions>(options => options.AddPolicy(DeploymentSettings.CorsPolicyName, policy))));
        using var client = modified.CreateClient(ClientOptions());
        async Task<HttpResponseMessage> Preflight(string origin)
        {
            using var request = new HttpRequestMessage(HttpMethod.Options, "/api/cart");
            request.Headers.Add("Origin", origin);
            request.Headers.Add("Access-Control-Request-Method", "GET");
            request.Headers.Add("Access-Control-Request-Headers", "authorization");
            return await client.SendAsync(request);
        }
        const string allowedOrigin = "https://shop.example.invalid";
        using var allowed = await Preflight(allowedOrigin);
        Assert.Equal(HttpStatusCode.NoContent, allowed.StatusCode);
        Assert.Equal(allowedOrigin, Assert.Single(allowed.Headers.GetValues("Access-Control-Allow-Origin")));
        Assert.False(allowed.Headers.Contains("Access-Control-Allow-Credentials"));
        using var denied = await Preflight("https://untrusted.example.invalid");
        Assert.False(denied.Headers.Contains("Access-Control-Allow-Origin"));
        using var anonymous = await client.GetAsync("/api/cart");
        Assert.Equal(HttpStatusCode.Unauthorized, anonymous.StatusCode);
    }

    private static IConfiguration Config(string? key = null, string? value = null)
    {
        var entries = new Dictionary<string, string?>
        {
            ["ConnectionStrings:DefaultConnection"] = "Server=localhost;Database=FlowerShop;Integrated Security=True;Encrypt=True;TrustServerCertificate=False;MultipleActiveResultSets=False",
            ["AllowedHosts"] = "api.example.invalid",
            ["Cors:AllowedOrigins:0"] = "https://shop.example.invalid",
            ["Checkout:VoucherRedemptionEnabled"] = "false",
            ["PayOS:ClientId"] = "test-client",
            ["PayOS:ApiKey"] = "test-key",
            ["PayOS:ChecksumKey"] = "test-checksum",
            ["WebApp:BaseUrl"] = "https://shop.example.invalid",
            ["EmailSettings:SmtpHost"] = "smtp.example.invalid",
            ["EmailSettings:SmtpPort"] = "587",
            ["EmailSettings:SmtpUser"] = "shop@example.invalid",
            ["EmailSettings:SmtpPass"] = "test-only",
            ["Telegram:BotToken"] = "1:test-only",
            ["Telegram:ChatId"] = "-1001",
            ["Proxy:TrustedAddresses:0"] = "10.0.0.4",
            ["Shipping:Province"] = "Tỉnh Quảng Bình",
            ["Shipping:Fee"] = "30000",
            ["Shipping:Tiers:0:From"] = "500000",
            ["Shipping:Tiers:0:Fee"] = "15000",
            ["Shipping:Tiers:1:From"] = "1000000",
            ["Shipping:Tiers:1:Fee"] = "0",
            ["Cloudinary:CloudName"] = "test-only",
            ["Cloudinary:ApiKey"] = "test-only",
            ["Cloudinary:ApiSecret"] = "test-only"
        };
        if (key is not null) entries[key] = value;
        return new ConfigurationBuilder().AddInMemoryCollection(entries).Build();
    }

    private static WebApplicationFactoryClientOptions ClientOptions() => new()
    {
        BaseAddress = new Uri("https://localhost"), AllowAutoRedirect = false
    };
    private static string Connection() => Environment.GetEnvironmentVariable("FLOWERSHOP_TEST_CONNECTION_STRING")
        ?? throw new InvalidOperationException("Missing FLOWERSHOP_TEST_CONNECTION_STRING.");
}
