using FlowerShop.Domain.Enums;

namespace FlowerShop.Application.DTOs.Orders;

// Nonbinding amounts of the current cart. Checkout calculates them again.
public sealed record CheckoutQuoteDto(
    string? VoucherCode,
    decimal Subtotal,
    decimal ShippingFee,
    decimal DiscountAmount,
    decimal TotalAmount,
    DateTime QuotedAtUtc,
    IReadOnlyList<PaymentMethod> PaymentMethods);
