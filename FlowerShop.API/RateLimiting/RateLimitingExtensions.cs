using System.Globalization;
using System.Net;
using System.Net.Sockets;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.RateLimiting;

namespace FlowerShop.API.RateLimiting;

public static class RateLimitingExtensions
{
    public const string ChatSend = "chat-send";
    public const string ChatEvents = "chat-events";

    public static IServiceCollection AddApiRateLimiting(
        this IServiceCollection services)
    {
        services.AddSingleton<SignInAttemptLimiter>();
        return services.AddRateLimiter(options =>
        {
            options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
            options.OnRejected = (context, _) =>
            {
                if (context.Lease.TryGetMetadata(MetadataName.RetryAfter, out var wait))
                    context.HttpContext.Response.Headers.RetryAfter =
                        Math.Ceiling(wait.TotalSeconds).ToString(CultureInfo.InvariantCulture);
                return ValueTask.CompletedTask;
            };

            // For each customer address
            AddPolicy(options, "auth-login", 10, TimeSpan.FromMinutes(1), AddressKey);
            AddPolicy(options, "auth-register", 5, TimeSpan.FromMinutes(10), AddressKey);
            AddPolicy(options, "auth-recovery", 10, TimeSpan.FromMinutes(10), AddressKey);
            // For each account. An open order page asks for the payment state every 10 seconds.
            AddPolicy(options, "payment", 20, TimeSpan.FromMinutes(1), AccountKey);
            AddPolicy(options, ChatSend, 30, TimeSpan.FromMinutes(1), AccountKey);
            // Connections open at the same time, one for each visible page of the account
            options.AddPolicy(ChatEvents, context => RateLimitPartition.GetConcurrencyLimiter(AccountKey(context),
                _ => new ConcurrencyLimiterOptions { PermitLimit = 20, QueueLimit = 0 }));
        });
    }

    private static void AddPolicy(RateLimiterOptions options, string name, int limit, TimeSpan window,
        Func<HttpContext, string> key)
        => options.AddPolicy(name, context => RateLimitPartition.GetFixedWindowLimiter(key(context),
            _ => new FixedWindowRateLimiterOptions { PermitLimit = limit, Window = window, QueueLimit = 0 }));

    private static string AccountKey(HttpContext context)
        => context.User.FindFirst("sub")?.Value ?? AddressKey(context);

    private static string AddressKey(HttpContext context)
    {
        var address = context.Connection.RemoteIpAddress;
        if (address is null) return "unknown";
        if (address.IsIPv4MappedToIPv6) address = address.MapToIPv4();
        // One IPv6 customer owns a whole /64 network and can change the rest at will.
        return address.AddressFamily == AddressFamily.InterNetworkV6
            ? new IPAddress([.. address.GetAddressBytes().AsSpan(0, 8), .. new byte[8]]).ToString()
            : address.ToString();
    }
}
