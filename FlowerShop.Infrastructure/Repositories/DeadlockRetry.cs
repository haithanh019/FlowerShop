using Microsoft.Data.SqlClient;

namespace FlowerShop.Infrastructure.Repositories;

// When two statements wait for each other, SQL Server ends one with error 1205 and asks to run it again.
// Only for work outside a transaction, because the error also rolls a whole transaction back.
internal static class DeadlockRetry
{
    internal static async Task<T> RunAsync<T>(Func<Task<T>> work)
    {
        for (var attempt = 1; ; attempt++)
        {
            try
            {
                return await work();
            }
            // EF Core wraps the error in its own exception.
            catch (Exception ex) when (attempt < 3 && ex.GetBaseException() is SqlException { Number: 1205 })
            {
            }
        }
    }
}
