namespace FlowerShop.API.BackgroundJobs;

// Runs one method of a scoped service again and again while the API is up.
public sealed class PeriodicWorker<TService>(
    IServiceProvider services,
    TimeSpan interval,
    Func<TService, CancellationToken, Task> run) : BackgroundService
    where TService : notnull
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        var logger = services.GetRequiredService<ILogger<PeriodicWorker<TService>>>();
        using var timer = new PeriodicTimer(interval);
        while (await timer.WaitForNextTickAsync(stoppingToken))
        {
            try
            {
                await using var scope = services.CreateAsyncScope();
                await run(scope.ServiceProvider.GetRequiredService<TService>(), stoppingToken);
            }
            catch (Exception ex) when (!stoppingToken.IsCancellationRequested)
            {
                // For example the database is down. An exception here would stop the whole API.
                logger.LogError(ex, "Background job {Job} could not run", typeof(TService).Name);
            }
        }
    }
}
