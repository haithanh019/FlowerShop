namespace FlowerShop.Application.DTOs.Orders;

public sealed record PaymentLinkDto(string CheckoutUrl, DateTime ExpiresAtUtc);
