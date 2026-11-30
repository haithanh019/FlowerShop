namespace FlowerShop.Application.Common.Concurrency;

public static class ReviewLockKeys
{
    // Every command affecting a review must acquire this same immutable item key.
    public static string ForOrderItem(Guid orderItemId)
        => $"flower-shop:review-item:{orderItemId:N}";
}
