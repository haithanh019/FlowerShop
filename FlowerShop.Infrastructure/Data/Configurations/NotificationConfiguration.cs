using FlowerShop.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace FlowerShop.Infrastructure.Data.Configurations;

public sealed class NotificationConfiguration
    : BaseEntityConfiguration<Notification>
{
    public override void Configure(
        EntityTypeBuilder<Notification> builder)
    {
        base.Configure(builder);

        // Table and Check Constraints
        builder.ToTable("Notifications", table =>
        {
            table.HasCheckConstraint(
                "CK_Notifications_Type",
                "[Type] IN (1, 2, 3, 4)");

            table.HasCheckConstraint(
                "CK_Notifications_OrderEvent",
                """
                (
                    ([OrderId] IS NULL
                        AND [EventKind] IS NULL)
                    OR
                    (
                        [OrderId] IS NOT NULL
                        AND [EventKind] IS NOT NULL
                        AND
                        (
                            ([Type] = 1
                                AND [EventKind] IN (1, 2, 3, 4, 5, 6))
                            OR
                            ([Type] = 2
                                AND [EventKind] IN (7, 8, 9, 10, 11))
                        )
                    )
                )
                """);
        });

        // Foreign Keys
        builder.Property(x => x.UserId)
            .IsRequired();

        builder.Property(x => x.OrderId)
            .IsRequired(false);

        // Notification Information
        builder.Property(x => x.Type)
            .HasConversion<int>()
            .IsRequired();

        builder.Property(x => x.EventKind)
            .HasConversion<int>()
            .IsRequired(false);

        builder.Property(x => x.Title)
            .HasMaxLength(200)
            .IsRequired();

        builder.Property(x => x.Content)
            .HasMaxLength(4000)
            .IsRequired();

        // Navigation Target
        builder.Property(x => x.TargetUrl)
            .HasMaxLength(2048)
            .IsRequired(false);

        // Read Status
        builder.Property(x => x.ReadAt)
            .HasPrecision(3)
            .IsRequired(false);

        // Calculated Property
        builder.Ignore(x => x.IsRead);

        // User (1) -> Notification (N)
        builder.HasOne(x => x.User)
            .WithMany(x => x.Notifications)
            .HasForeignKey(x => x.UserId)
            .OnDelete(DeleteBehavior.NoAction)
            .IsRequired();

        // Order (1) -> Notification (N)
        builder.HasOne(x => x.Order)
            .WithMany()
            .HasForeignKey(x => x.OrderId)
            .OnDelete(DeleteBehavior.NoAction)
            .IsRequired(false);

        // Existing General Index
        builder.HasIndex(
            x => new { x.UserId, x.CreatedAt },
            "IX_Notifications_UserId_CreatedAt");

        // Existing Unread Filtered Index
        builder.HasIndex(
            x => new { x.UserId, x.CreatedAt },
            "IX_Notifications_Unread_UserId_CreatedAt")
            .HasFilter("[ReadAt] IS NULL");

        // Unique Order Event
        builder.HasIndex(x => new
        {
            x.OrderId,
            x.EventKind
        })
        .IsUnique()
        .HasDatabaseName(
            "UX_Notifications_OrderId_EventKind")
        .HasFilter(
            "[OrderId] IS NOT NULL AND [EventKind] IS NOT NULL");
    }
}