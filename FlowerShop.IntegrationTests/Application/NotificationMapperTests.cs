using FlowerShop.Application.Mappings;
using FlowerShop.Domain.Entities;
using FlowerShop.Domain.Enums;
using Xunit;

namespace FlowerShop.IntegrationTests.Application;

public sealed class NotificationMapperTests
{
    [Theory]
    [InlineData(null, null)]
    [InlineData("", null)]
    [InlineData("/", "/")]
    [InlineData("/promotions/summer-2026", "/promotions/summer-2026")]
    [InlineData("https://example.invalid", null)]
    [InlineData("//example.invalid", null)]
    [InlineData("/\\example.invalid", null)]
    [InlineData("/%2fexample.invalid", null)]
    [InlineData("/a/../b", null)]
    [InlineData("/a//b", null)]
    [InlineData("/redirect?next=https://example.invalid", null)]
    [InlineData("/a#fragment", null)]
    [InlineData(" /orders", null)]
    [InlineData("/a\nb", null)]
    public void LegacyTarget_ShouldAllowOnlyConservativeRelativePaths(string? input, string? expected)
    {
        var row = new Notification { Type = NotificationType.System, TargetUrl = input };
        Assert.Equal(expected, NotificationMapper.ToDto(row).TargetUrl);
    }

    [Fact]
    public void LinkedTarget_ShouldMatchOwnOrderAndNormalizeUtc()
    {
        var orderId = Guid.NewGuid();
        var created = new DateTime(2026, 11, 30, 10, 0, 0, DateTimeKind.Unspecified);
        var row = new Notification
        {
            OrderId = orderId, EventKind = NotificationEventKind.OrderPlaced,
            Type = NotificationType.Order, TargetUrl = $"/orders/{orderId:D}",
            CreatedAt = created, ReadAt = created.AddMinutes(1)
        };
        var dto = NotificationMapper.ToDto(row);
        Assert.Equal($"/orders/{orderId:D}", dto.TargetUrl);
        Assert.Equal(orderId, dto.OrderId);
        Assert.Equal(row.EventKind, dto.EventKind);
        Assert.True(dto.IsRead);
        Assert.Equal(created.Ticks, dto.CreatedAtUtc.Ticks);
        Assert.Equal(DateTimeKind.Utc, dto.CreatedAtUtc.Kind);
        Assert.Equal(DateTimeKind.Utc, dto.ReadAtUtc!.Value.Kind);
        row.TargetUrl = $"/orders/{Guid.NewGuid():D}";
        Assert.Null(NotificationMapper.ToDto(row).TargetUrl);
        row.TargetUrl = "/promotions";
        Assert.Null(NotificationMapper.ToDto(row).TargetUrl);
        row.ReadAt = null;
        Assert.False(NotificationMapper.ToDto(row).IsRead);
        Assert.Null(NotificationMapper.ToDto(row).ReadAtUtc);
    }
}
