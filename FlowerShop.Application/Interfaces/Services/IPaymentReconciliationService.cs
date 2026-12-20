namespace FlowerShop.Application.Interfaces.Services;

public interface IPaymentReconciliationService
{
    // Closes links that are no longer needed and cancels online orders that were not paid in time.
    // One order that fails does not stop the others; it is tried again in the next run.
    Task RunAsync(CancellationToken cancellationToken = default);
}
