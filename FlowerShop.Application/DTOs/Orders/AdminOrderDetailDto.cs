
namespace FlowerShop.Application.DTOs.Orders;

// OnlineReceivedAmount: everything the customer transferred, which is what a refund must return.
public sealed record AdminOrderDetailDto(
    Guid CustomerUserId,
    string CustomerEmail,
    OrderDetailDto Order,
    decimal OnlineReceivedAmount);
