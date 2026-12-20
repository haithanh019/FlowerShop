using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace FlowerShop.Infrastructure.Data.Migrations
{
    /// <inheritdoc />
    public partial class AddOnlinePaymentSupport : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "UX_Payments_OneSettledPerOrder",
                table: "Payments");

            migrationBuilder.DropCheckConstraint(
                name: "CK_Payments_Status_Valid",
                table: "Payments");

            migrationBuilder.DropCheckConstraint(
                name: "CK_Notifications_OrderEvent",
                table: "Notifications");

            migrationBuilder.AddColumn<DateTime>(
                name: "ExpiresAt",
                table: "Payments",
                type: "datetime2(3)",
                precision: 3,
                nullable: true);

            migrationBuilder.CreateTable(
                name: "PaymentAttempts",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    PaymentId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    Reference = table.Column<long>(type: "bigint", nullable: false),
                    Status = table.Column<int>(type: "int", nullable: false),
                    Amount = table.Column<decimal>(type: "decimal(18,2)", precision: 18, scale: 2, nullable: false),
                    CheckoutUrl = table.Column<string>(type: "nvarchar(2048)", maxLength: 2048, nullable: true),
                    ReceivedAmount = table.Column<decimal>(type: "decimal(18,2)", precision: 18, scale: 2, nullable: true),
                    TransactionReference = table.Column<string>(type: "nvarchar(256)", maxLength: 256, nullable: true),
                    CompletedAt = table.Column<DateTime>(type: "datetime2(3)", precision: 3, nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "datetime2(3)", precision: 3, nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "datetime2(3)", precision: 3, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_PaymentAttempts", x => x.Id);
                    table.CheckConstraint("CK_PaymentAttempts_Amounts_Positive", "[Amount] > 0 AND ([ReceivedAmount] IS NULL OR [ReceivedAmount] > 0)");
                    table.CheckConstraint("CK_PaymentAttempts_Reference_Positive", "[Reference] > 0");
                    table.CheckConstraint("CK_PaymentAttempts_Status_Valid", "[Status] IN (0, 1, 2)");
                    table.ForeignKey(
                        name: "FK_PaymentAttempts_Payments_PaymentId",
                        column: x => x.PaymentId,
                        principalTable: "Payments",
                        principalColumn: "Id");
                });

            migrationBuilder.CreateIndex(
                name: "IX_Payments_Pending_ExpiresAt",
                table: "Payments",
                column: "ExpiresAt",
                filter: "[Status] = 0 AND [ExpiresAt] IS NOT NULL");

            migrationBuilder.CreateIndex(
                name: "UX_Payments_OneSettledPerOrder",
                table: "Payments",
                column: "OrderId",
                unique: true,
                filter: "[Status] IN (2, 5, 6)");

            migrationBuilder.AddCheckConstraint(
                name: "CK_Payments_Status_Valid",
                table: "Payments",
                sql: "[Status] BETWEEN 0 AND 6");

            migrationBuilder.AddCheckConstraint(
                name: "CK_Notifications_OrderEvent",
                table: "Notifications",
                sql: "(\r\n    ([OrderId] IS NULL\r\n        AND [EventKind] IS NULL)\r\n    OR\r\n    (\r\n        [OrderId] IS NOT NULL\r\n        AND [EventKind] IS NOT NULL\r\n        AND\r\n        (\r\n            ([Type] = 1\r\n                AND [EventKind] IN (1, 2, 3, 4, 5, 6))\r\n            OR\r\n            ([Type] = 2\r\n                AND [EventKind] IN (7, 8, 9, 10, 11))\r\n        )\r\n    )\r\n)");

            migrationBuilder.CreateIndex(
                name: "UX_PaymentAttempts_OneOpenPerPayment",
                table: "PaymentAttempts",
                column: "PaymentId",
                unique: true,
                filter: "[Status] = 0");

            migrationBuilder.CreateIndex(
                name: "UX_PaymentAttempts_Reference",
                table: "PaymentAttempts",
                column: "Reference",
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "PaymentAttempts");

            migrationBuilder.DropIndex(
                name: "IX_Payments_Pending_ExpiresAt",
                table: "Payments");

            migrationBuilder.DropIndex(
                name: "UX_Payments_OneSettledPerOrder",
                table: "Payments");

            migrationBuilder.DropCheckConstraint(
                name: "CK_Payments_Status_Valid",
                table: "Payments");

            migrationBuilder.DropCheckConstraint(
                name: "CK_Notifications_OrderEvent",
                table: "Notifications");

            migrationBuilder.DropColumn(
                name: "ExpiresAt",
                table: "Payments");

            migrationBuilder.CreateIndex(
                name: "UX_Payments_OneSettledPerOrder",
                table: "Payments",
                column: "OrderId",
                unique: true,
                filter: "[Status] IN (2, 5)");

            migrationBuilder.AddCheckConstraint(
                name: "CK_Payments_Status_Valid",
                table: "Payments",
                sql: "[Status] BETWEEN 0 AND 5");

            migrationBuilder.AddCheckConstraint(
                name: "CK_Notifications_OrderEvent",
                table: "Notifications",
                sql: "(\r\n    ([OrderId] IS NULL\r\n        AND [EventKind] IS NULL)\r\n    OR\r\n    (\r\n        [OrderId] IS NOT NULL\r\n        AND [EventKind] IS NOT NULL\r\n        AND\r\n        (\r\n            ([Type] = 1\r\n                AND [EventKind] IN (1, 2, 3, 4, 5, 6))\r\n            OR\r\n            ([Type] = 2\r\n                AND [EventKind] = 7)\r\n        )\r\n    )\r\n)");
        }
    }
}
