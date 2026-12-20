using System.Net;
using System.Net.Http.Json;
using FlowerShop.API.RateLimiting;
using FlowerShop.IntegrationTests.Helpers;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using Xunit;

namespace FlowerShop.IntegrationTests.Application;

public sealed class CustomerLimitTests
{
    private const string Website = "127.0.0.1", Stranger = "203.0.113.9";

    [Fact]
    public async Task CustomersBehindTheWebsite_ShouldNotShareALimit()
    {
        await WithClientAsync(async send =>
        {
            for (var i = 0; i < 10; i++) Assert.Equal(HttpStatusCode.Unauthorized, (await send(Website, "198.51.100.1")).StatusCode);
            var refused = await send(Website, "198.51.100.1");
            Assert.Equal(HttpStatusCode.TooManyRequests, refused.StatusCode);
            Assert.InRange(refused.Headers.RetryAfter!.Delta!.Value.TotalSeconds, 1, 60);
            Assert.Equal(HttpStatusCode.Unauthorized, (await send(Website, "198.51.100.2")).StatusCode);
            // Only the last address was seen by a server of ours. Earlier ones come from the customer.
            Assert.Equal(HttpStatusCode.TooManyRequests, (await send(Website, "198.51.100.77, 198.51.100.1")).StatusCode);
        });
    }

    [Fact]
    public async Task AddressesClaimedByStrangers_ShouldBeIgnored()
    {
        await WithClientAsync(async send =>
        {
            for (var i = 0; i < 10; i++) Assert.Equal(HttpStatusCode.Unauthorized, (await send(Stranger, $"198.51.100.{i + 1}")).StatusCode);
            Assert.Equal(HttpStatusCode.TooManyRequests, (await send(Stranger, "198.51.100.50")).StatusCode);
            Assert.Equal(HttpStatusCode.Unauthorized, (await send(Website, "198.51.100.50")).StatusCode);
        });
    }

    [Fact]
    public async Task OneIPv6Network_ShouldCountAsOneCustomer()
    {
        await WithClientAsync(async send =>
        {
            for (var i = 1; i <= 10; i++) await send(Website, $"2001:db8:1:2::{i}");
            Assert.Equal(HttpStatusCode.TooManyRequests, (await send(Website, "2001:db8:1:2:ffff::1")).StatusCode);
            Assert.Equal(HttpStatusCode.Unauthorized, (await send(Website, "2001:db8:1:3::1")).StatusCode);
        });
    }

    [Fact]
    public async Task GuessingOneAccountFromManyAddresses_ShouldBeStopped()
    {
        await WithClientAsync(async send =>
        {
            for (var i = 1; i <= 20; i++) Assert.Equal(HttpStatusCode.Unauthorized, (await send(Website, $"198.51.100.{i}")).StatusCode);
            Assert.Equal(HttpStatusCode.TooManyRequests, (await send(Website, "198.51.100.30")).StatusCode);
        }, email: "limit@example.invalid");
        using var attempts = new SignInAttemptLimiter();
        for (var i = 0; i < 20; i++) attempts.CountFailure(" An@Example.invalid ");
        Assert.True(attempts.IsBlocked("an@example.invalid"));
        Assert.False(attempts.IsBlocked("binh@example.invalid"));
    }

    // send(address of the connection, X-Forwarded-For). A fresh email each time unless one is given.
    private static async Task WithClientAsync(Func<Func<string, string, Task<HttpResponseMessage>>, Task> action, string? email = null)
    {
        var connection = Environment.GetEnvironmentVariable("FLOWERSHOP_TEST_CONNECTION_STRING")
            ?? throw new InvalidOperationException("Missing FLOWERSHOP_TEST_CONNECTION_STRING.");
        using var factory = new TestApiFactory(connection);
        using var host = factory.WithWebHostBuilder(builder => builder.ConfigureTestServices(services =>
            services.AddSingleton<IStartupFilter, ConnectionAddress>()));
        using var client = host.CreateClient(new() { BaseAddress = new Uri("https://localhost") });
        await action(async (remote, forwarded) =>
        {
            using var request = new HttpRequestMessage(HttpMethod.Post, "/api/auth/login")
            {
                Content = JsonContent.Create(new { email = email ?? $"{Guid.NewGuid():N}@example.invalid", password = "wrong-password" })
            };
            request.Headers.Add(ConnectionAddress.Header, remote);
            request.Headers.Add("X-Forwarded-For", forwarded);
            return await client.SendAsync(request);
        });
    }

    // The test server has no network connection, so a header sets its address.
    private sealed class ConnectionAddress : IStartupFilter
    {
        internal const string Header = "X-Test-Connection";

        public Action<IApplicationBuilder> Configure(Action<IApplicationBuilder> next) => app =>
        {
            app.Use((HttpContext context, RequestDelegate run) =>
            {
                context.Connection.RemoteIpAddress = IPAddress.Parse(context.Request.Headers[Header].ToString());
                return run(context);
            });
            next(app);
        };
    }
}
