using FlowerShop.Domain.Common;
using FlowerShop.Domain.Interfaces;
using Microsoft.Extensions.Logging;
using PayOS;
using PayOS.Exceptions;
using PayOS.Models.V2.PaymentRequests;

namespace FlowerShop.Infrastructure.Payments;

public sealed class PayOSGateway(PayOSSettings settings, ILogger<PayOSGateway> logger) : IPaymentGateway, IDisposable
{
    private readonly PayOSClient client = new(new PayOSOptions
    {
        ClientId = settings.ClientId,
        ApiKey = settings.ApiKey,
        ChecksumKey = settings.ChecksumKey,
        BaseUrl = settings.BaseUrl.ToString(),
        TimeoutMs = 8_000, // The website waits 15 seconds in total.
        MaxRetries = 0,
        Logger = logger
    });

    public async Task<string> CreateLinkAsync(
        long reference, Guid orderId, decimal amount, DateTime expiresAtUtc, CancellationToken cancellationToken = default)
    {
        var orderPage = new Uri(settings.WebAppUrl, $"/orders/{orderId:D}").ToString();
        var link = await CallAsync(() => client.PaymentRequests.CreateAsync(new CreatePaymentLinkRequest
        {
            OrderCode = reference,
            Amount = decimal.ToInt64(amount),
            // payOS allows 9 characters for bank accounts that are not linked through it.
            Description = $"FS{reference % 10_000_000:D7}",
            ReturnUrl = orderPage,
            CancelUrl = orderPage,
            ExpiredAt = new DateTimeOffset(expiresAtUtc).ToUnixTimeSeconds()
        }, new() { CancellationToken = cancellationToken }));
        return link.CheckoutUrl;
    }

    public async Task<GatewayLinkState?> GetStateAsync(long reference, CancellationToken cancellationToken = default)
    {
        try
        {
            var link = await CallAsync(() => client.PaymentRequests.GetAsync(
                reference, new() { CancellationToken = cancellationToken }));
            return new GatewayLinkState(link.Status switch
            {
                PaymentLinkStatus.Paid => GatewayLinkStatus.Paid,
                PaymentLinkStatus.Cancelled or PaymentLinkStatus.Expired or PaymentLinkStatus.Failed
                    => GatewayLinkStatus.Closed,
                _ => GatewayLinkStatus.Open
            }, link.AmountPaid, link.Transactions?
                .OrderByDescending(x => x.TransactionDateTime, StringComparer.Ordinal).FirstOrDefault()?.Reference);
        }
        catch (PaymentGatewayException ex) when (ex.InnerException is NotFoundException or ApiException { ErrorCode: "101" })
        {
            return null;
        }
    }

    public Task CancelLinkAsync(long reference, CancellationToken cancellationToken = default)
        => CallAsync(() => client.PaymentRequests.CancelAsync(
            reference, requestOptions: new() { CancellationToken = cancellationToken }));

    public async Task<long?> ReadWebhookReferenceAsync(string body)
    {
        try
        {
            return (await client.Webhooks.VerifyAsync(body)).OrderCode;
        }
        catch (PayOSException)
        {
            return null;
        }
    }

    public void Dispose() => client.Dispose();

    private static async Task<T> CallAsync<T>(Func<Task<T>> call)
    {
        try
        {
            return await call();
        }
        catch (PayOSException ex)
        {
            throw new PaymentGatewayException(ex);
        }
    }
}
