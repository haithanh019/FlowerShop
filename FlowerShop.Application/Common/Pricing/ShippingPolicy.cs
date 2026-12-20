namespace FlowerShop.Application.Common.Pricing;

// One fee for every address, in VND. A larger order can have a lower fee or none.
// Tiers are ordered by From, a subtotal before the discount.
public sealed record ShippingPolicy(decimal Fee, params ShippingTier[] Tiers)
{
    public decimal FeeFor(decimal subtotal) => Tiers.LastOrDefault(x => subtotal >= x.From)?.Fee ?? Fee;
}

public sealed record ShippingTier(decimal From, decimal Fee);
