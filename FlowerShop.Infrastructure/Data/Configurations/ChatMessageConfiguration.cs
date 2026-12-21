using FlowerShop.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace FlowerShop.Infrastructure.Data.Configurations;

public sealed class ChatMessageConfiguration
    : BaseEntityConfiguration<ChatMessage>
{
    public override void Configure(EntityTypeBuilder<ChatMessage> builder)
    {
        base.Configure(builder);

        builder.ToTable("ChatMessages");

        builder.Property(x => x.Content).HasMaxLength(1000).IsRequired();
        builder.Property(x => x.ReadAt).HasPrecision(3);

        builder.HasIndex(x => new { x.CustomerId, x.CreatedAt })
            .HasDatabaseName("IX_ChatMessages_CustomerId_CreatedAt");
        // The number of unread messages is read on every page
        builder.HasIndex(x => new { x.CustomerId, x.AdminId })
            .HasDatabaseName("IX_ChatMessages_Unread")
            .HasFilter("[ReadAt] IS NULL");

        builder.HasOne(x => x.Customer)
            .WithMany()
            .HasForeignKey(x => x.CustomerId)
            .OnDelete(DeleteBehavior.NoAction);
        builder.HasOne<User>()
            .WithMany()
            .HasForeignKey(x => x.AdminId)
            .OnDelete(DeleteBehavior.NoAction);
    }
}
