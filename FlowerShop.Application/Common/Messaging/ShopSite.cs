namespace FlowerShop.Application.Common.Messaging;

// The address of the website, for links in messages.
public sealed record ShopSite(Uri BaseUrl)
{
    public string LinkTo(string path) => new Uri(BaseUrl, path).ToString();
}
