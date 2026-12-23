using FlowerShop.Domain.Enums;

namespace FlowerShop.Application.DTOs.Orders;

public sealed record OrderSummaryDto(
    Guid OrderId,
    string OrderCode,
    OrderStatus Status,
    PaymentMethod? PaymentMethod,
    PaymentStatus? PaymentStatus,
    int TotalQuantity,
    decimal TotalAmount,
    DateTime CreatedAt,
    // The product that stands for the order in a list, and how many different ones there are.
    Guid? FirstProductId,
    string? FirstProductName,
    int ProductCount);
