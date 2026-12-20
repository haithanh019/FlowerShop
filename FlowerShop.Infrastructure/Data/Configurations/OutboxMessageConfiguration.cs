using FlowerShop.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace FlowerShop.Infrastructure.Data.Configurations;

public sealed class OutboxMessageConfiguration
    : BaseEntityConfiguration<OutboxMessage>
{
    public override void Configure(EntityTypeBuilder<OutboxMessage> builder)
    {
        base.Configure(builder);

        builder.ToTable("OutboxMessages", table =>
            table.HasCheckConstraint("CK_OutboxMessages_Status_Valid", "[Status] IN (0, 1, 2)"));

        builder.Property(x => x.Kind).HasConversion<int>();
        builder.Property(x => x.Status).HasConversion<int>();
        builder.Property(x => x.NextAttemptAt).HasPrecision(3);
        builder.Property(x => x.SentAt).HasPrecision(3);
        builder.Property(x => x.LastError).HasMaxLength(200);

        // Waiting messages by time
        builder.HasIndex(x => x.NextAttemptAt)
            .HasFilter("[Status] = 0")
            .HasDatabaseName("IX_OutboxMessages_Pending_NextAttemptAt");

        // Recent messages of one account
        builder.HasIndex(x => new { x.SubjectId, x.Kind, x.CreatedAt });
    }
}
