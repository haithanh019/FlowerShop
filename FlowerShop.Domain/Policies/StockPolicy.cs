namespace FlowerShop.Domain.Policies;

public static class StockPolicy
{
    // The same limit as "Sắp hết hàng" on the admin overview of the website.
    public const int LowQuantity = 5;
}
