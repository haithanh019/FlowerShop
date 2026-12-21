using System.Collections.Concurrent;
using System.Runtime.CompilerServices;
using System.Threading.Channels;

namespace FlowerShop.Application.Common.Realtime;

// Tells open pages that a conversation changed. A signal carries no content: the page reads the
// new state through the normal API, so a lost connection never loses a message.
// Lives in the memory of one server. Several servers would need a shared channel.
public sealed class ChatSignals
{
    public const string Changed = "changed";
    public const string Idle = "idle";
    private static readonly TimeSpan IdleInterval = TimeSpan.FromSeconds(20);

    private readonly ConcurrentDictionary<Channel<bool>, Guid?> _listeners = new();

    public void Publish(Guid customerId)
    {
        foreach (var (channel, listener) in _listeners)
            if (listener is null || listener == customerId)
                channel.Writer.TryWrite(true);
    }

    // Without a customer: every conversation. Starts with one signal, because messages may have
    // arrived before the connection. An idle signal keeps the connection open.
    public async IAsyncEnumerable<string> ListenAsync(Guid? customerId, DateTimeOffset until,
        [EnumeratorCancellation] CancellationToken cancellationToken = default)
    {
        // One slot: many messages at once become one signal.
        var channel = Channel.CreateBounded<bool>(
            new BoundedChannelOptions(1) { FullMode = BoundedChannelFullMode.DropWrite });
        _listeners[channel] = customerId;
        try
        {
            yield return Changed;
            while (until - DateTimeOffset.UtcNow is { Ticks: > 0 } remaining)
            {
                var limit = remaining < IdleInterval ? remaining : IdleInterval;
                yield return await WaitAsync(channel.Reader, limit, cancellationToken) ? Changed : Idle;
            }
        }
        finally
        {
            _listeners.TryRemove(channel, out _);
        }
    }

    private static async Task<bool> WaitAsync(ChannelReader<bool> reader, TimeSpan limit,
        CancellationToken cancellationToken)
    {
        using var timeout = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
        timeout.CancelAfter(limit);
        try
        {
            return await reader.ReadAsync(timeout.Token);
        }
        catch (OperationCanceledException) when (!cancellationToken.IsCancellationRequested)
        {
            return false;
        }
    }
}
