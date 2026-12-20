namespace FlowerShop.Application.Common.Pricing;

// One fee for every address, in VND. Free from the given subtotal (before the discount), if any.
public sealed record ShippingPolicy(decimal Fee, decimal? FreeFrom)
{
    public decimal FeeFor(decimal subtotal) => subtotal >= FreeFrom ? 0m : Fee;
}
