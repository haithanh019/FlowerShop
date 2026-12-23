using System.ComponentModel.DataAnnotations;
using FlowerShop.Application.Common.Notifications;
using FlowerShop.Application.Common.Exceptions;
using FlowerShop.Application.Common.Idempotency;
using FlowerShop.Application.Common.Payments;
using FlowerShop.Application.Common.Pricing;
using FlowerShop.Application.Common.Validation;
using FlowerShop.Application.DTOs.Orders;
using FlowerShop.Application.Interfaces.Services;
using FlowerShop.Domain.Entities;
using FlowerShop.Domain.Enums;
using FlowerShop.Domain.Interfaces;
using FlowerShop.Domain.Interfaces.Repositories;
using FlowerShop.Domain.Policies;

namespace FlowerShop.Application.Services;

public sealed class CheckoutService(
    IUnitOfWork unitOfWork,
    IProductStockRepository stockRepository,
    ICheckoutPricingService pricingService,
    IVoucherUsageWriteRepository voucherUsage,
    CheckoutVoucherRollout rollout,
    ShippingPolicy shipping,
    OnlinePaymentSettings onlinePayments)
    : ICheckoutService
{
    public async Task<CheckoutResultDto> CheckoutAsync(
        Guid userId,
        CheckoutRequestDto dto,
        CancellationToken cancellationToken = default)
    {
        if (userId == Guid.Empty)
            throw new ValidationException("INVALID_USER_ID");

        ArgumentNullException.ThrowIfNull(dto);
        Validator.ValidateObject(dto, new ValidationContext(dto), validateAllProperties: true);

        var orderCode = $"FS-{dto.CheckoutRequestId:N}";
        var fingerprint = CheckoutRequestFingerprint.Compute(dto);
        var voucherCode = VoucherInputPolicy.NormalizeCode(dto.VoucherCode);
        var isOnline = PaymentLifecyclePolicy.IsOnline(dto.PaymentMethod);

        return await unitOfWork.ExecuteInLockedTransactionAsync(
            $"flower-shop:cart:{userId:N}",
            async ct =>
            {
                // 1. Replay the committed payload, before checking current cart or pricing.
                var existingOrder = await unitOfWork.GetRepository<Order>().GetByAsync(
                    x => x.OrderCode == orderCode, cancellationToken: ct);

                if (existingOrder is not null)
                {
                    if (existingOrder.UserId != userId)
                        throw new BusinessException(BusinessErrorType.Conflict, "CHECKOUT_REQUEST_ID_IN_USE");
                    // Serialize replay reads with cancellation, status transitions and COD settlement.
                    // The initial lookup identifies the order only; its status may already be stale.
                    await unitOfWork.AcquireTransactionLockAsync(
                        $"flower-shop:order:{existingOrder.Id:N}", ct);
                    existingOrder = await unitOfWork.GetRepository<Order>().GetByIdAsync(
                        existingOrder.Id, trackChanges: false, cancellationToken: ct)
                        ?? throw new BusinessException(BusinessErrorType.Conflict, "CHECKOUT_ORDER_DATA_INCOMPLETE");
                    if (existingOrder.UserId != userId)
                        throw new BusinessException(BusinessErrorType.Conflict, "CHECKOUT_REQUEST_ID_IN_USE");
                    if (existingOrder.CheckoutRequestFingerprint is null)
                        throw new BusinessException(BusinessErrorType.Conflict, "CHECKOUT_REQUEST_NOT_VERIFIABLE");
                    if (!StringComparer.Ordinal.Equals(existingOrder.CheckoutRequestFingerprint, fingerprint))
                        throw new BusinessException(BusinessErrorType.Conflict, "CHECKOUT_REQUEST_MISMATCH");

                    // Detect incomplete v2 orders potentially created before the rollout guard.
                    // Do not silently replay a voucher request at undiscounted pricing.
                    if (voucherCode is not null &&
                        (existingOrder.VoucherId is null || existingOrder.DiscountAmount <= 0m))
                        throw new BusinessException(BusinessErrorType.Conflict, "CHECKOUT_ORDER_DATA_INCOMPLETE");

                    var previousItems = await unitOfWork.GetRepository<OrderItem>().FindAsync(
                        x => x.OrderId == existingOrder.Id, cancellationToken: ct);
                    var previousPayments = await unitOfWork.GetRepository<Payment>().FindAsync(
                        x => x.OrderId == existingOrder.Id, cancellationToken: ct);

                    if (!OrderFinancialConsistency.HasValidPayment(existingOrder, previousPayments) ||
                        !OrderFinancialConsistency.HasValidOrderItems(existingOrder, previousItems))
                        throw new BusinessException(BusinessErrorType.Conflict, "CHECKOUT_ORDER_DATA_INCOMPLETE");

                    var previousPayment = previousPayments[0];
                    var previousResultItems = previousItems.OrderBy(x => x.ProductId)
                        .Select(x => new OrderItemDto(x.ProductId, x.ProductName,
                            x.UnitPrice, x.Quantity, x.LineTotal)).ToArray();

                    return new CheckoutResultDto(existingOrder.Id, existingOrder.OrderCode,
                        existingOrder.Status, previousPayment.Method, previousPayment.Status,
                        existingOrder.Subtotal, existingOrder.ShippingFee, existingOrder.DiscountAmount,
                        existingOrder.TotalAmount, previousResultItems, existingOrder.CreatedAt, IsReplay: true);
                }

                if (isOnline && !onlinePayments.Enabled)
                    throw new BusinessException(BusinessErrorType.Conflict, "ONLINE_PAYMENT_NOT_ENABLED");

                // Emergency rollout guard: block new voucher redemption only.
                if (voucherCode is not null && !rollout.Enabled)
                    throw new BusinessException(BusinessErrorType.Conflict, "CHECKOUT_VOUCHER_NOT_ENABLED");

                // 2. Verify address ownership and the delivery area.
                var address = await unitOfWork.GetRepository<UserAddress>().GetByAsync(
                    x => x.Id == dto.ShippingAddressId && x.UserId == userId, cancellationToken: ct)
                    ?? throw new BusinessException(BusinessErrorType.NotFound, "SHIPPING_ADDRESS_NOT_FOUND");
                if (!shipping.DeliversTo(address.Province, address.CountryCode))
                    throw new BusinessException(BusinessErrorType.Conflict, "SHIPPING_AREA_NOT_SUPPORTED");

                // 3. Find the user's cart.
                var cart = await unitOfWork.GetRepository<Cart>().GetByAsync(
                    x => x.UserId == userId, cancellationToken: ct)
                    ?? throw new BusinessException(BusinessErrorType.Conflict, "CART_EMPTY");

                // 4. Load CartItems with tracking.
                var itemRepository = unitOfWork.GetRepository<CartItem>();
                var cartItems = await itemRepository.FindAsync(x => x.CartId == cart.Id,
                    trackChanges: true, cancellationToken: ct);
                if (cartItems.Count == 0)
                    throw new BusinessException(BusinessErrorType.Conflict, "CART_EMPTY");
                if (cartItems.Any(x => x.Quantity <= 0))
                    throw new BusinessException(BusinessErrorType.Conflict, "CART_INVALID_QUANTITY");

                // 5. Load products in one query.
                var productIds = cartItems.Select(x => x.ProductId).Distinct().ToArray();
                var products = await unitOfWork.GetRepository<Product>().FindAsync(
                    x => productIds.Contains(x.Id), cancellationToken: ct);
                var productLookup = products.ToDictionary(x => x.Id);

                // 6. Build immutable order item snapshots.
                var orderItems = new List<OrderItem>();
                foreach (var cartItem in cartItems.OrderBy(x => x.ProductId))
                {
                    if (!productLookup.TryGetValue(cartItem.ProductId, out var product))
                        throw new BusinessException(BusinessErrorType.Conflict, "CART_PRODUCT_UNAVAILABLE");
                    if (!product.IsActive)
                        throw new BusinessException(BusinessErrorType.Conflict, "PRODUCT_INACTIVE");
                    if (product.StockQuantity < cartItem.Quantity)
                        throw new BusinessException(BusinessErrorType.Conflict, "INSUFFICIENT_STOCK");

                    orderItems.Add(new OrderItem
                    {
                        ProductId = product.Id, ProductName = product.Name,
                        UnitPrice = product.Price, Quantity = cartItem.Quantity
                    });
                }

                // 7. Shared pricing. The voucher lock remains held until commit/rollback.
                var subtotal = CheckoutPricingPolicy.CalculateSubtotal(
                    orderItems.Select(x => (x.UnitPrice, x.Quantity)));
                var prepared = await pricingService.PrepareAsync(userId, voucherCode, subtotal, ct);
                var price = prepared.Price;

                // Fail closed if the internal pricing result does not match the request.
                if (price.Subtotal != subtotal ||
                    CheckoutPricingPolicy.CalculateTotal(subtotal, price.ShippingFee,
                        price.DiscountAmount) != price.TotalAmount)
                    throw new BusinessException(BusinessErrorType.Conflict, "CHECKOUT_PRICING_INCONSISTENT");

                // The customer must confirm again when the amount differs from the one shown.
                if (dto.ExpectedTotalAmount is { } shownTotal && shownTotal != price.TotalAmount)
                    throw new BusinessException(BusinessErrorType.Conflict, "CHECKOUT_TOTAL_CHANGED");

                if (!onlinePayments.MethodsFor(price.TotalAmount).Contains(dto.PaymentMethod))
                    throw new BusinessException(BusinessErrorType.Conflict, "ONLINE_PAYMENT_AMOUNT_NOT_SUPPORTED");

                if (voucherCode is null)
                {
                    if (prepared.VoucherId is not null || prepared.ExpectedUsedCount is not null ||
                        price.DiscountAmount != 0m)
                        throw new BusinessException(BusinessErrorType.Conflict, "CHECKOUT_PRICING_INCONSISTENT");
                }
                else
                {
                    if (!rollout.Enabled)
                        throw new BusinessException(BusinessErrorType.Conflict, "CHECKOUT_VOUCHER_NOT_ENABLED");
                    if (prepared.VoucherId is not Guid voucherId || voucherId == Guid.Empty ||
                        prepared.ExpectedUsedCount is not int expected || expected < 0 ||
                        price.DiscountAmount <= 0m)
                        throw new BusinessException(BusinessErrorType.Conflict, "CHECKOUT_PRICING_INCONSISTENT");

                    // Atomic update under the voucher lock. Any later failure rolls back this write.
                    if (!await voucherUsage.TryIncrementAsync(voucherId, expected, ct))
                        throw new BusinessException(BusinessErrorType.Conflict, "VOUCHER_USAGE_UPDATE_FAILED");
                }

                // 8. Decrease stock atomically in a consistent order.
                foreach (var item in orderItems.OrderBy(x => x.ProductId))
                {
                    if (!await stockRepository.TryDecreaseAsync(item.ProductId, item.Quantity, ct))
                        throw new BusinessException(BusinessErrorType.Conflict, "INSUFFICIENT_STOCK");
                }

                // 9. Persist the order and payment in the same transaction.
                var order = new Order
                {
                    UserId = userId,
                    VoucherId = prepared.VoucherId,
                    OrderCode = orderCode,
                    CheckoutRequestFingerprint = fingerprint,
                    Status = OrderStatus.Pending,
                    RecipientName = address.RecipientName,
                    RecipientPhone = address.RecipientPhone,
                    ShippingAddressLine = address.AddressLine,
                    ShippingWard = address.Ward,
                    ShippingDistrict = address.District,
                    ShippingProvince = address.Province,
                    ShippingCountryCode = address.CountryCode,
                    ShippingPostalCode = address.PostalCode,
                    Note = dto.Note,
                    Subtotal = price.Subtotal,
                    ShippingFee = price.ShippingFee,
                    DiscountAmount = price.DiscountAmount,
                    TotalAmount = price.TotalAmount,
                    Items = orderItems,
                    Payments =
                    [
                        new Payment
                        {
                            Method = dto.PaymentMethod,
                            Status = PaymentStatus.Pending,
                            Amount = price.TotalAmount,
                            Currency = "VND"
                        }
                    ]
                };
                if (isOnline)
                    order.Payments.Single().ExpiresAt = order.CreatedAt + onlinePayments.HoldTime;
                await unitOfWork.GetRepository<Order>().AddAsync(order, ct);
                await OrderNotificationWriter.StageStatusAsync(unitOfWork, order, order.CreatedAt, ct);

                // This transaction holds the product rows, so the quantities are final.
                // Only the order that crosses the limit tells the shop.
                var left = await unitOfWork.GetRepository<Product>().FindAsync(
                    x => productIds.Contains(x.Id) && x.StockQuantity <= StockPolicy.LowQuantity, cancellationToken: ct);
                foreach (var product in left.Where(x =>
                    x.StockQuantity + orderItems.Where(i => i.ProductId == x.Id).Sum(i => i.Quantity) > StockPolicy.LowQuantity))
                    await OrderNotificationWriter.QueueAsync(unitOfWork, OutboxMessageKind.ShopLowStock, product.Id, order.CreatedAt, ct);

                // 10. Clear checked-out CartItems.
                foreach (var cartItem in cartItems)
                    itemRepository.Delete(cartItem);

                // 11. UnitOfWork saves and commits; result uses the order snapshots.
                var resultItems = orderItems.Select(x => new OrderItemDto(x.ProductId,
                    x.ProductName, x.UnitPrice, x.Quantity, x.LineTotal)).ToArray();
                return new CheckoutResultDto(order.Id, order.OrderCode, order.Status,
                    dto.PaymentMethod, PaymentStatus.Pending, order.Subtotal,
                    order.ShippingFee, order.DiscountAmount, order.TotalAmount, resultItems, order.CreatedAt);
            }, cancellationToken);
    }
}
