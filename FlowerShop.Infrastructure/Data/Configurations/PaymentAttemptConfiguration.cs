using FlowerShop.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace FlowerShop.Infrastructure.Data.Configurations;

public sealed class PaymentAttemptConfiguration
    : BaseEntityConfiguration<PaymentAttempt>
{
    public override void Configure(EntityTypeBuilder<PaymentAttempt> builder)
    {
        base.Configure(builder);

        builder.ToTable("PaymentAttempts", table =>
        {
            table.HasCheckConstraint("CK_PaymentAttempts_Reference_Positive", "[Reference] > 0");
            table.HasCheckConstraint("CK_PaymentAttempts_Amounts_Positive",
                "[Amount] > 0 AND ([ReceivedAmount] IS NULL OR [ReceivedAmount] > 0)");
            table.HasCheckConstraint("CK_PaymentAttempts_Status_Valid", "[Status] IN (0, 1, 2)");
        });

        builder.Property(x => x.Status).HasConversion<int>();
        builder.Property(x => x.Amount).HasPrecision(18, 2);
        builder.Property(x => x.ReceivedAmount).HasPrecision(18, 2);
        builder.Property(x => x.CheckoutUrl).HasMaxLength(2048);
        builder.Property(x => x.TransactionReference).HasMaxLength(256);
        builder.Property(x => x.CompletedAt).HasPrecision(3);

        // Payment (1) -> PaymentAttempt (N)
        builder.HasOne(x => x.Payment)
            .WithMany(x => x.Attempts)
            .HasForeignKey(x => x.PaymentId)
            .OnDelete(DeleteBehavior.NoAction)
            .IsRequired();

        builder.HasIndex(x => x.Reference)
            .IsUnique()
            .HasDatabaseName("UX_PaymentAttempts_Reference");

        // A payment has one usable link at a time.
        builder.HasIndex(x => x.PaymentId, "UX_PaymentAttempts_OneOpenPerPayment")
            .IsUnique()
            .HasFilter("[Status] = 0");
    }
}
