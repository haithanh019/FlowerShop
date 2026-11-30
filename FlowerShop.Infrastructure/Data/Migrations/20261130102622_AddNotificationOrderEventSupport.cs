using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace FlowerShop.Infrastructure.Data.Migrations
{
    /// <inheritdoc />
    public partial class AddNotificationOrderEventSupport : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "EventKind",
                table: "Notifications",
                type: "int",
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "OrderId",
                table: "Notifications",
                type: "uniqueidentifier",
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "UX_Notifications_OrderId_EventKind",
                table: "Notifications",
                columns: new[] { "OrderId", "EventKind" },
                unique: true,
                filter: "[OrderId] IS NOT NULL AND [EventKind] IS NOT NULL");

            migrationBuilder.AddCheckConstraint(
                name: "CK_Notifications_OrderEvent",
                table: "Notifications",
                sql: "(\r\n    ([OrderId] IS NULL\r\n        AND [EventKind] IS NULL)\r\n    OR\r\n    (\r\n        [OrderId] IS NOT NULL\r\n        AND [EventKind] IS NOT NULL\r\n        AND\r\n        (\r\n            ([Type] = 1\r\n                AND [EventKind] IN (1, 2, 3, 4, 5, 6))\r\n            OR\r\n            ([Type] = 2\r\n                AND [EventKind] = 7)\r\n        )\r\n    )\r\n)");

            migrationBuilder.AddForeignKey(
                name: "FK_Notifications_Orders_OrderId",
                table: "Notifications",
                column: "OrderId",
                principalTable: "Orders",
                principalColumn: "Id");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_Notifications_Orders_OrderId",
                table: "Notifications");

            migrationBuilder.DropIndex(
                name: "UX_Notifications_OrderId_EventKind",
                table: "Notifications");

            migrationBuilder.DropCheckConstraint(
                name: "CK_Notifications_OrderEvent",
                table: "Notifications");

            migrationBuilder.DropColumn(
                name: "EventKind",
                table: "Notifications");

            migrationBuilder.DropColumn(
                name: "OrderId",
                table: "Notifications");
        }
    }
}
