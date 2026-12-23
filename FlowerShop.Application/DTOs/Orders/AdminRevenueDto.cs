namespace FlowerShop.Application.DTOs.Orders;

// Money received and kept: paid Payments by the day they were paid, in Vietnam time.
// Payments that are refunded or wait for a refund do not count.
public sealed record AdminRevenueDto(
    RevenueTotalDto Today,
    RevenueTotalDto Last7Days,
    RevenueTotalDto ThisMonth,
    // The last 30 days, oldest first, also the days without money.
    IReadOnlyList<RevenueDayDto> Days);

public sealed record RevenueTotalDto(decimal Amount, int OrderCount);

public sealed record RevenueDayDto(DateOnly Date, decimal Amount, int OrderCount);
