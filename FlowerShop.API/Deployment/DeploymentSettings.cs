using System.Globalization;
using System.Net;
using FlowerShop.Application.Common.Pricing;
using FlowerShop.Infrastructure.Email;
using FlowerShop.Infrastructure.Payments;
using FlowerShop.Infrastructure.Telegram;
using Microsoft.AspNetCore.Cors.Infrastructure;
using Microsoft.Data.SqlClient;

namespace FlowerShop.API.Deployment;

// Startup-only configuration. Never serialize or log this object or its connection string.
public sealed class DeploymentSettings
{
    public const string CorsPolicyName = "FlowerShopFrontend";
    public string ConnectionString { get; }
    public string[] AllowedOrigins { get; }
    public IPNetwork[] TrustedProxies { get; }
    public bool? VoucherRedemptionEnabled { get; }
    public ShippingPolicy? Shipping { get; }
    public Uri? WebAppUrl { get; }
    public PayOSSettings? PayOS { get; }
    public EmailSettings? Email { get; }
    public TelegramSettings? Telegram { get; }

    private DeploymentSettings(string connectionString, string[] origins, IPNetwork[] trustedProxies, bool? voucherEnabled,
        ShippingPolicy? shipping, Uri? webAppUrl, PayOSSettings? payOS, EmailSettings? email, TelegramSettings? telegram)
    {
        ConnectionString = connectionString;
        AllowedOrigins = origins;
        TrustedProxies = trustedProxies;
        VoucherRedemptionEnabled = voucherEnabled;
        Shipping = shipping;
        WebAppUrl = webAppUrl;
        PayOS = payOS;
        Email = email;
        Telegram = telegram;
    }

    public static DeploymentSettings Load(IConfiguration configuration, bool deployed)
    {
        ArgumentNullException.ThrowIfNull(configuration);
        var connection = configuration.GetConnectionString("DefaultConnection");
        if (string.IsNullOrWhiteSpace(connection))
            throw new InvalidOperationException("ConnectionStrings:DefaultConnection is required.");

        var origins = configuration.GetSection("Cors:AllowedOrigins").GetChildren()
            .Select(x => x.Value ?? string.Empty).ToArray();
        foreach (var origin in origins)
        {
            // Origins are exact scheme/host/port values, not URLs with paths or wildcards.
            if (!Uri.TryCreate(origin, UriKind.Absolute, out var uri) ||
                (uri.Scheme != Uri.UriSchemeHttps && uri.Scheme != Uri.UriSchemeHttp) ||
                string.IsNullOrEmpty(uri.Host) || origin.Contains('*') ||
                !string.Equals(origin, uri.GetLeftPart(UriPartial.Authority), StringComparison.Ordinal) ||
                !string.IsNullOrEmpty(uri.UserInfo) || (deployed && uri.Scheme != Uri.UriSchemeHttps))
                throw new InvalidOperationException("Cors:AllowedOrigins must contain canonical origins only; deployed origins must use HTTPS.");
        }
        origins = origins.Distinct(StringComparer.Ordinal).ToArray();

        var trustedProxies = ReadTrustedProxies(configuration, deployed);

        bool? voucherEnabled = null;
        var flag = configuration["Checkout:VoucherRedemptionEnabled"];
        if (flag is not null)
        {
            if (!bool.TryParse(flag, out var enabled))
                throw new InvalidOperationException("Checkout:VoucherRedemptionEnabled must be true or false.");
            voucherEnabled = enabled;
        }

        // Amounts in VND. Without a fee the Application default (free delivery) applies.
        var shipping = ReadShipping(configuration);

        var webAppUrl = ReadBaseUrl(configuration, "WebApp:BaseUrl", deployed);
        var payOS = ReadPayOS(configuration, webAppUrl);
        var email = ReadEmail(configuration, webAppUrl);
        var telegram = ReadTelegram(configuration, webAppUrl);

        if (deployed)
        {
            if (voucherEnabled is null)
                throw new InvalidOperationException("Checkout:VoucherRedemptionEnabled must be explicitly configured for deployment.");
            if (shipping is null)
                throw new InvalidOperationException("Shipping:Fee must be explicitly configured for deployment.");
            if (email is null)
                throw new InvalidOperationException("EmailSettings is required for deployment: forgotten passwords need mail.");
            var hosts = (configuration["AllowedHosts"] ?? string.Empty)
                .Split(';', StringSplitOptions.TrimEntries | StringSplitOptions.RemoveEmptyEntries);
            if (hosts.Length == 0 || hosts.Any(x => x.Contains('*') || x.Contains('/') || x.Contains(':') || x.Any(char.IsWhiteSpace)))
                throw new InvalidOperationException("AllowedHosts must explicitly list deployed host names without wildcards, schemes or ports.");

            SqlConnectionStringBuilder sql;
            try { sql = new SqlConnectionStringBuilder(connection); }
            catch (ArgumentException) { throw new InvalidOperationException("DefaultConnection is not a valid SQL Server connection string."); }
            if (string.IsNullOrWhiteSpace(sql.DataSource) || string.IsNullOrWhiteSpace(sql.InitialCatalog) ||
                string.Equals(sql.InitialCatalog, "FlowerShop_Test", StringComparison.OrdinalIgnoreCase) ||
                sql.MultipleActiveResultSets || sql.TrustServerCertificate ||
                !new[] { "Mandatory", "Strict", "True" }.Contains(sql.Encrypt.ToString(), StringComparer.OrdinalIgnoreCase))
                throw new InvalidOperationException("Deployment requires an explicit non-test SQL database, MARS disabled, encryption enabled and certificate validation.");
            foreach (var field in new[] { "CloudName", "ApiKey", "ApiSecret" })
                if (string.IsNullOrWhiteSpace(configuration[$"Cloudinary:{field}"]))
                    throw new InvalidOperationException($"Cloudinary:{field} is required for deployment.");
        }
        return new DeploymentSettings(connection, origins, trustedProxies, voucherEnabled, shipping, webAppUrl, payOS, email, telegram);
    }

    // The servers of the website. Without them all customers would share one sign-in limit.
    private static IPNetwork[] ReadTrustedProxies(IConfiguration configuration, bool deployed)
    {
        var values = configuration.GetSection("Proxy:TrustedAddresses").GetChildren()
            .Select(x => x.Value ?? string.Empty).ToArray();
        if (values.Length == 0)
            return deployed
                ? throw new InvalidOperationException("Proxy:TrustedAddresses must list the addresses of the website's servers for deployment.")
                : [new(IPAddress.Loopback, 32), new(IPAddress.IPv6Loopback, 128)];
        return values.Select(value =>
        {
            if (IPAddress.TryParse(value, out var address))
                return new IPNetwork(address, address.GetAddressBytes().Length * 8);
            // A network for everyone would let anyone claim any address.
            return IPNetwork.TryParse(value, out var network) && network.PrefixLength >= 8
                ? network
                : throw new InvalidOperationException("Proxy:TrustedAddresses must hold addresses or networks such as 10.0.0.4 or 10.0.0.0/24.");
        }).ToArray();
    }

    // Without any key the shop offers COD only. A half-filled section is a mistake.
    private static PayOSSettings? ReadPayOS(IConfiguration configuration, Uri? webAppUrl)
        => ReadTogether(configuration, "PayOS", webAppUrl, "ClientId", "ApiKey", "ChecksumKey") is { } keys
            ? new PayOSSettings(keys[0], keys[1], keys[2],
                ReadBaseUrl(configuration, "PayOS:BaseUrl", true) ?? new Uri("https://api-merchant.payos.vn"), webAppUrl!)
            : null;

    // Optional only outside a deployment. Without it no mail is sent; the messages of the last two days go out once it is configured.
    private static EmailSettings? ReadEmail(IConfiguration configuration, Uri? webAppUrl)
    {
        if (ReadTogether(configuration, "EmailSettings", webAppUrl, "SmtpHost", "SmtpPort", "SmtpUser", "SmtpPass") is not { } values)
            return null;
        if (!int.TryParse(values[1], NumberStyles.None, CultureInfo.InvariantCulture, out var port) || port is 0 or > 65535)
            throw new InvalidOperationException("EmailSettings:SmtpPort must be a port number, e.g. 587.");
        var from = configuration["EmailSettings:FromAddress"] is { Length: > 0 } address ? address : values[2];
        if (!System.Net.Mail.MailAddress.TryCreate(from, out _))
            throw new InvalidOperationException("EmailSettings:FromAddress must be a mail address when SmtpUser is not one.");
        return new EmailSettings(values[0], port, values[2], values[3], from);
    }

    // Without it the shop gets no notices. The group must be private: anyone in it sees the orders.
    private static TelegramSettings? ReadTelegram(IConfiguration configuration, Uri? webAppUrl)
    {
        if (ReadTogether(configuration, "Telegram", webAppUrl, "BotToken", "ChatId") is not { } values) return null;
        // The token becomes part of an address.
        if (!System.Text.RegularExpressions.Regex.IsMatch(values[0], @"\A[0-9]+:[A-Za-z0-9_-]+\z"))
            throw new InvalidOperationException("Telegram:BotToken must be the token given by BotFather.");
        if (!long.TryParse(values[1], NumberStyles.AllowLeadingSign, CultureInfo.InvariantCulture, out _))
            throw new InvalidOperationException("Telegram:ChatId must be the number of the group, e.g. -1001234567890.");
        return new TelegramSettings(values[0], values[1]);
    }

    // All values or none. These features link to the website, so its address is needed too.
    private static string[]? ReadTogether(
        IConfiguration configuration, string section, Uri? webAppUrl, params string[] names)
    {
        var values = names.Select(name => configuration[$"{section}:{name}"]).ToArray();
        if (values.All(string.IsNullOrWhiteSpace)) return null;
        if (values.Any(string.IsNullOrWhiteSpace))
            throw new InvalidOperationException($"{section}: {string.Join(", ", names)} are required together.");
        if (webAppUrl is null)
            throw new InvalidOperationException($"WebApp:BaseUrl is required with {section}: messages and payments link to that address.");
        return values!;
    }

    private static Uri? ReadBaseUrl(IConfiguration configuration, string key, bool httpsOnly)
    {
        var text = configuration[key];
        if (string.IsNullOrWhiteSpace(text)) return null;
        if (!Uri.TryCreate(text, UriKind.Absolute, out var uri) || uri.PathAndQuery != "/" || uri.UserInfo.Length > 0 ||
            (uri.Scheme != Uri.UriSchemeHttps && (httpsOnly || uri.Scheme != Uri.UriSchemeHttp)))
            throw new InvalidOperationException($"{key} must be an address such as https://shop.example, without a path.");
        return uri;
    }

    private static ShippingPolicy? ReadShipping(IConfiguration configuration)
    {
        var fee = ReadMoney(configuration, "Shipping:Fee");
        var previous = new ShippingTier(0m, fee ?? 0m);
        var tiers = new List<ShippingTier>();
        foreach (var item in configuration.GetSection("Shipping:Tiers").GetChildren())
        {
            // A mistake here would charge customers of larger orders more.
            if (fee is null || ReadMoney(configuration, $"{item.Path}:From") is not { } from ||
                ReadMoney(configuration, $"{item.Path}:Fee") is not { } tierFee || from <= previous.From || tierFee >= previous.Fee)
                throw new InvalidOperationException("Shipping:Tiers requires Shipping:Fee, and each tier needs a higher From and a lower Fee than the one before.");
            tiers.Add(previous = new ShippingTier(from, tierFee));
        }
        var province = configuration["Shipping:Province"]?.Trim();
        // An empty name would silently open the shop to the whole country.
        if (province is not null && (province.Length == 0 || fee is null))
            throw new InvalidOperationException("Shipping:Province must name one province and requires Shipping:Fee.");
        return fee is { } value ? new ShippingPolicy(value, [.. tiers]) { Province = province } : null;
    }

    private static decimal? ReadMoney(IConfiguration configuration, string key)
    {
        var text = configuration[key];
        if (string.IsNullOrEmpty(text)) return null;
        // Whole VND only, so "30.000" is refused instead of being read as 30.
        if (!decimal.TryParse(text, NumberStyles.None, CultureInfo.InvariantCulture, out var value) ||
            !CheckoutPricingPolicy.IsStoredMoney(value))
            throw new InvalidOperationException($"{key} must be a whole amount in VND, e.g. 30000.");
        return value;
    }

    public CorsPolicy CreateCorsPolicy() => new CorsPolicyBuilder()
        .WithOrigins(AllowedOrigins)
        .WithMethods("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS")
        .WithHeaders("Authorization", "Content-Type", "Accept", "OData-Version", "OData-MaxVersion", "Prefer")
        .WithExposedHeaders("Location", "Retry-After", "OData-Version", "WWW-Authenticate")
        .Build();
}
