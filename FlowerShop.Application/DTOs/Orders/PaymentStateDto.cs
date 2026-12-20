using FlowerShop.Domain.Enums;

namespace FlowerShop.Application.DTOs.Orders;

public sealed record PaymentStateDto(PaymentStatus PaymentStatus);
