using FlowerShop.Application.Interfaces.Services;

namespace FlowerShop.API.BackgroundJobs;

public sealed class PaymentReconciliationWorker(
    IServiceScopeFactory scopes,
    ILogger<PaymentReconciliationWorker> logger) : BackgroundService
{
    private static readonly TimeSpan Interval = TimeSpan.FromMinutes(1);

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(Interval);
        while (await timer.WaitForNextTickAsync(stoppingToken))
        {
            try
            {
                await using var scope = scopes.CreateAsyncScope();
                await scope.ServiceProvider.GetRequiredService<IPaymentReconciliationService>()
                    .RunAsync(stoppingToken);
            }
            catch (Exception ex) when (!stoppingToken.IsCancellationRequested)
            {
                // For example the database is down. An exception here would stop the whole API.
                logger.LogError(ex, "Payment reconciliation could not run");
            }
        }
    }
}
