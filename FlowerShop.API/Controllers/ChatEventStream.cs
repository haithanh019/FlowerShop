using System.Globalization;
using FlowerShop.Application.Common.Realtime;

namespace FlowerShop.API.Controllers;

// Server-sent events for one signed-in page. Closes when the token expires or the server stops.
internal static class ChatEventStream
{
    public static IResult Open(HttpContext context, Guid? customerId)
    {
        var services = context.RequestServices;
        var stop = CancellationTokenSource.CreateLinkedTokenSource(context.RequestAborted,
            services.GetRequiredService<IHostApplicationLifetime>().ApplicationStopping);
        context.Response.RegisterForDispose(stop);
        var expires = DateTimeOffset.FromUnixTimeSeconds(
            long.Parse(context.User.FindFirst("exp")!.Value, CultureInfo.InvariantCulture));
        return TypedResults.ServerSentEvents(
            services.GetRequiredService<ChatSignals>().ListenAsync(customerId, expires, stop.Token));
    }
}
