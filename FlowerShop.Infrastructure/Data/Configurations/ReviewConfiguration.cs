using FlowerShop.Domain.Entities;
using FlowerShop.Domain.Enums;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace FlowerShop.Infrastructure.Data.Configurations;

public sealed class ReviewConfiguration
    : BaseEntityConfiguration<Review>
{
    public override void Configure(
        EntityTypeBuilder<Review> builder)
    {
        base.Configure(builder);

        builder.ToTable("Reviews", table =>
        {
            table.HasCheckConstraint(
                "CK_Reviews_Rating_Range",
                "[Rating] BETWEEN 1 AND 5");
            table.HasCheckConstraint(
                "CK_Reviews_Status_Valid",
                "[Status] IN (0, 1, 2)");
            // Timestamp and moderator ID are present together. A reason cannot
            // exist without moderation metadata. Deleted retains that metadata.
            table.HasCheckConstraint(
                "CK_Reviews_Moderation_Metadata",
                """
                (([ModeratedAt] IS NULL AND [ModeratedByUserId] IS NULL AND [ModerationReason] IS NULL)
                 OR ([ModeratedAt] IS NOT NULL AND [ModeratedByUserId] IS NOT NULL))
                """);
            // Explicit IS NOT NULL prevents SQL CHECK UNKNOWN from accepting NULL.
            // Application validation must additionally reject all Unicode whitespace.
            table.HasCheckConstraint(
                "CK_Reviews_Moderation_Status",
                """
                (([Status] = 0 AND [ModerationReason] IS NULL)
                 OR ([Status] = 1 AND [ModeratedAt] IS NOT NULL AND [ModeratedByUserId] IS NOT NULL
                     AND [ModerationReason] IS NOT NULL AND LEN(LTRIM(RTRIM([ModerationReason]))) > 0)
                 OR ([Status] = 2 AND ([ModerationReason] IS NULL OR LEN(LTRIM(RTRIM([ModerationReason]))) > 0)))
                """);
        });

        builder.Property(x => x.Rating)
            .IsRequired();
        builder.Property(x => x.Comment)
            .HasMaxLength(2000)
            .IsRequired(false);

        builder.Property(x => x.Status)
            .HasConversion<int>()
            .HasDefaultValue(ReviewStatus.Published)
            .IsRequired();
        builder.Property(x => x.ModerationReason)
            .HasMaxLength(500)
            .IsRequired(false);
        builder.Property(x => x.ModeratedAt)
            .HasPrecision(3)
            .IsRequired(false);

        // Original author relationship remains unchanged.
        builder.HasOne(x => x.User)
            .WithMany(x => x.Reviews)
            .HasForeignKey(x => x.UserId)
            .OnDelete(DeleteBehavior.NoAction)
            .IsRequired();

        builder.HasOne(x => x.Product)
            .WithMany(x => x.Reviews)
            .HasForeignKey(x => x.ProductId)
            .OnDelete(DeleteBehavior.NoAction)
            .IsRequired();

        builder.HasOne(x => x.OrderItem)
            .WithOne(x => x.Review)
            .HasForeignKey<Review>(x => x.OrderItemId)
            .OnDelete(DeleteBehavior.NoAction)
            .IsRequired();

        // Distinct optional relationship, without reusing User.Reviews.
        builder.HasOne(x => x.ModeratedByUser)
            .WithMany()
            .HasForeignKey(x => x.ModeratedByUserId)
            .OnDelete(DeleteBehavior.NoAction)
            .IsRequired(false);

        // Keep uniqueness unconditional, including soft-deleted reviews.
        builder.HasIndex(x => x.OrderItemId)
            .IsUnique()
            .HasDatabaseName("UX_Reviews_OrderItemId");

        builder.HasIndex(x => new { x.ProductId, x.CreatedAt })
            .HasDatabaseName("IX_Reviews_ProductId_CreatedAt");
        builder.HasIndex(x => new { x.UserId, x.CreatedAt })
            .HasDatabaseName("IX_Reviews_UserId_CreatedAt");

        builder.HasIndex(x => x.ModeratedByUserId)
            .HasDatabaseName("IX_Reviews_ModeratedByUserId");
        builder.HasIndex(x => new { x.ProductId, x.Status, x.CreatedAt, x.Id })
            .HasDatabaseName("IX_Reviews_ProductId_Status_CreatedAt_Id");
    }
}
