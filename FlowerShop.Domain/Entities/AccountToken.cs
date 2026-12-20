using FlowerShop.Domain.Common;
using FlowerShop.Domain.Enums;

namespace FlowerShop.Domain.Entities;

// The newest code mailed to a user for one purpose. Only its hash is stored.
public class AccountToken : BaseEntity
{
    public Guid UserId { get; set; }
    public AccountTokenPurpose Purpose { get; set; }
    public byte[] TokenHash { get; set; } = [];
    public DateTime ExpiresAt { get; set; }

    public User User { get; set; } = null!;
}
