using FlowerShop.Domain.Entities;
using FlowerShop.Infrastructure.Data;

namespace FlowerShop.Infrastructure.Repositories;

internal static class NotificationVisibilityQuery
{
    // One ownership predicate for page, unread count and both commands.
    // Correlated EXISTS avoids depending on optional navigation joins for UPDATE.
    internal static IQueryable<Notification> ForCustomer(this FlowerShopDbContext db, Guid userId)
        => db.Notifications.Where(x => x.UserId == userId &&
            (x.OrderId == null || db.Orders.Any(o => o.Id == x.OrderId && o.UserId == userId)));
}
