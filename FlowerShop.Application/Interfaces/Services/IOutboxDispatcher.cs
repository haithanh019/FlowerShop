namespace FlowerShop.Application.Interfaces.Services;

public interface IOutboxDispatcher
{
    // Sends the waiting messages. A message that fails waits longer each time and does not stop the others.
    Task RunAsync(CancellationToken cancellationToken = default);
}
