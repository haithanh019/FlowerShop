using System.Threading.RateLimiting;

namespace FlowerShop.API.RateLimiting;

// Slows down password guessing against one account from many addresses. Only failed sign-ins count,
// whether or not the account exists, so the answer tells nothing about the email.
public sealed class SignInAttemptLimiter : IDisposable
{
    private readonly PartitionedRateLimiter<string> limiter = PartitionedRateLimiter.Create<string, string>(
        account => RateLimitPartition.GetFixedWindowLimiter(account, _ => new FixedWindowRateLimiterOptions
        {
            PermitLimit = 20,
            Window = TimeSpan.FromMinutes(15),
            QueueLimit = 0
        }));

    public bool IsBlocked(string email) => limiter.GetStatistics(Key(email))?.CurrentAvailablePermits == 0;

    public void CountFailure(string email) => limiter.AttemptAcquire(Key(email)).Dispose();

    public void Dispose() => limiter.Dispose();

    private static string Key(string email) => email.Trim().ToLowerInvariant();
}
