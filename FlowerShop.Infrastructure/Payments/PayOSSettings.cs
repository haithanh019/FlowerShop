namespace FlowerShop.Infrastructure.Payments;

// Holds secrets: never log or serialize. WebAppUrl is where customers return after paying.
public sealed class PayOSSettings(
    string clientId, string apiKey, string checksumKey, Uri baseUrl, Uri webAppUrl)
{
    public string ClientId { get; } = clientId;
    public string ApiKey { get; } = apiKey;
    public string ChecksumKey { get; } = checksumKey;
    public Uri BaseUrl { get; } = baseUrl;
    public Uri WebAppUrl { get; } = webAppUrl;
}
