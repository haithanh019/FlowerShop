using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace FlowerShop.Infrastructure.Data.Migrations
{
    /// <inheritdoc />
    public partial class AddReviewModerationSupport : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<DateTime>(
                name: "ModeratedAt",
                table: "Reviews",
                type: "datetime2(3)",
                precision: 3,
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "ModeratedByUserId",
                table: "Reviews",
                type: "uniqueidentifier",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "ModerationReason",
                table: "Reviews",
                type: "nvarchar(500)",
                maxLength: 500,
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "Status",
                table: "Reviews",
                type: "int",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.CreateIndex(
                name: "IX_Reviews_ModeratedByUserId",
                table: "Reviews",
                column: "ModeratedByUserId");

            migrationBuilder.CreateIndex(
                name: "IX_Reviews_ProductId_Status_CreatedAt_Id",
                table: "Reviews",
                columns: new[] { "ProductId", "Status", "CreatedAt", "Id" });

            migrationBuilder.AddCheckConstraint(
                name: "CK_Reviews_Moderation_Metadata",
                table: "Reviews",
                sql: "(([ModeratedAt] IS NULL AND [ModeratedByUserId] IS NULL AND [ModerationReason] IS NULL)\n OR ([ModeratedAt] IS NOT NULL AND [ModeratedByUserId] IS NOT NULL))");

            migrationBuilder.AddCheckConstraint(
                name: "CK_Reviews_Moderation_Status",
                table: "Reviews",
                sql: "(([Status] = 0 AND [ModerationReason] IS NULL)\n OR ([Status] = 1 AND [ModeratedAt] IS NOT NULL AND [ModeratedByUserId] IS NOT NULL\n     AND [ModerationReason] IS NOT NULL AND LEN(LTRIM(RTRIM([ModerationReason]))) > 0)\n OR ([Status] = 2 AND ([ModerationReason] IS NULL OR LEN(LTRIM(RTRIM([ModerationReason]))) > 0)))");

            migrationBuilder.AddCheckConstraint(
                name: "CK_Reviews_Status_Valid",
                table: "Reviews",
                sql: "[Status] IN (0, 1, 2)");

            migrationBuilder.AddForeignKey(
                name: "FK_Reviews_Users_ModeratedByUserId",
                table: "Reviews",
                column: "ModeratedByUserId",
                principalTable: "Users",
                principalColumn: "Id");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_Reviews_Users_ModeratedByUserId",
                table: "Reviews");

            migrationBuilder.DropIndex(
                name: "IX_Reviews_ModeratedByUserId",
                table: "Reviews");

            migrationBuilder.DropIndex(
                name: "IX_Reviews_ProductId_Status_CreatedAt_Id",
                table: "Reviews");

            migrationBuilder.DropCheckConstraint(
                name: "CK_Reviews_Moderation_Metadata",
                table: "Reviews");

            migrationBuilder.DropCheckConstraint(
                name: "CK_Reviews_Moderation_Status",
                table: "Reviews");

            migrationBuilder.DropCheckConstraint(
                name: "CK_Reviews_Status_Valid",
                table: "Reviews");

            migrationBuilder.DropColumn(
                name: "ModeratedAt",
                table: "Reviews");

            migrationBuilder.DropColumn(
                name: "ModeratedByUserId",
                table: "Reviews");

            migrationBuilder.DropColumn(
                name: "ModerationReason",
                table: "Reviews");

            migrationBuilder.DropColumn(
                name: "Status",
                table: "Reviews");
        }
    }
}
