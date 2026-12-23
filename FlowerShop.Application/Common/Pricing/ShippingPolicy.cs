using System.Globalization;

namespace FlowerShop.Application.Common.Pricing;

// One fee for every address, in VND. A larger order can have a lower fee or none.
// Tiers are ordered by From, a subtotal before the discount.
public sealed record ShippingPolicy(decimal Fee, params ShippingTier[] Tiers)
{
    public decimal FeeFor(decimal subtotal) => Tiers.LastOrDefault(x => subtotal >= x.From)?.Fee ?? Fee;

    // The only province the shop delivers to, by its name before the merger of 2025, which is also
    // the name in the address lists. Null means every address.
    public string? Province { get; init; }

    public bool DeliversTo(string province, string countryCode) =>
        Province is null ||
        (string.Equals(countryCode, "VN", StringComparison.OrdinalIgnoreCase) &&
         CultureInfo.InvariantCulture.CompareInfo.Compare(ShortName(province), ShortName(Province),
             CompareOptions.IgnoreCase | CompareOptions.IgnoreNonSpace) == 0);

    // Customers can write "Quang Binh" for "Tỉnh Quảng Bình".
    private static string ShortName(string name)
    {
        const string prefix = "Tỉnh ";
        name = name.Trim().Normalize();
        return CultureInfo.InvariantCulture.CompareInfo.IsPrefix(name, prefix,
            CompareOptions.IgnoreCase | CompareOptions.IgnoreNonSpace) ? name[prefix.Length..].TrimStart() : name;
    }
}

public sealed record ShippingTier(decimal From, decimal Fee);
