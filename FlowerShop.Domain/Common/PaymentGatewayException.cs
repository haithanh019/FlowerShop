namespace FlowerShop.Domain.Common;

// The gateway gave no usable answer, so the result is unknown. Never treat it as unpaid.
public sealed class PaymentGatewayException(Exception innerException)
    : Exception("PAYMENT_GATEWAY_UNAVAILABLE", innerException);
