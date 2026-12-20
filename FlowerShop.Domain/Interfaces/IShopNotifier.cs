namespace FlowerShop.Domain.Interfaces;

// Short plain-text notices for the shop's staff.
public interface IShopNotifier
{
    Task SendAsync(string text, CancellationToken cancellationToken = default);
}
