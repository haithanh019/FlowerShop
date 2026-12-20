using FlowerShop.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace FlowerShop.Infrastructure.Data.Configurations;

public sealed class AccountTokenConfiguration
    : BaseEntityConfiguration<AccountToken>
{
    public override void Configure(EntityTypeBuilder<AccountToken> builder)
    {
        base.Configure(builder);

        builder.ToTable("AccountTokens", table =>
            table.HasCheckConstraint("CK_AccountTokens_Purpose_Valid", "[Purpose] IN (1, 2)"));

        builder.Property(x => x.Purpose).HasConversion<int>();
        builder.Property(x => x.TokenHash).HasMaxLength(32).IsFixedLength().IsRequired();
        builder.Property(x => x.ExpiresAt).HasPrecision(3);

        // A new code replaces the old one
        builder.HasIndex(x => new { x.UserId, x.Purpose })
            .IsUnique()
            .HasDatabaseName("UX_AccountTokens_UserId_Purpose");
        builder.HasIndex(x => x.TokenHash)
            .IsUnique()
            .HasDatabaseName("UX_AccountTokens_TokenHash");

        builder.HasOne(x => x.User)
            .WithMany()
            .HasForeignKey(x => x.UserId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}
