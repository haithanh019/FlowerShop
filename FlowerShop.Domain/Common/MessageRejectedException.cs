namespace FlowerShop.Domain.Common;

// The address or the message itself was refused for good.
public sealed class MessageRejectedException(string reason) : Exception(reason);
