using System.ComponentModel.DataAnnotations;
using System.Text.Json;
using FlowerShop.Application.DTOs.Notifications;
using FlowerShop.Domain.Enums;
using Xunit;

namespace FlowerShop.IntegrationTests.Application;

public sealed class NotificationDtoValidationTests
{
    [Fact]
    public void DefaultQuery_ShouldBeValid()
    {
        var dto = new NotificationQueryDto();

        Assert.Equal(1, dto.Page);
        Assert.Equal(10, dto.PageSize);
        Assert.Null(dto.Type);
        Assert.Null(dto.IsRead);

        Assert.Empty(Validate(dto));
    }

    [Theory]
    [InlineData(0)]
    [InlineData(-1)]
    [InlineData(int.MinValue)]
    public void InvalidPage_ShouldFail(int page)
    {
        var dto = new NotificationQueryDto
        {
            Page = page
        };

        Assert.Contains(
            Validate(dto),
            x => x.ErrorMessage == "INVALID_PAGE");
    }

    [Theory]
    [InlineData(0)]
    [InlineData(-1)]
    [InlineData(51)]
    [InlineData(int.MaxValue)]
    public void InvalidPageSize_ShouldFail(int pageSize)
    {
        var dto = new NotificationQueryDto
        {
            PageSize = pageSize
        };

        Assert.Contains(
            Validate(dto),
            x => x.ErrorMessage == "INVALID_PAGE_SIZE");
    }

    [Theory]
    [InlineData(1)]
    [InlineData(10)]
    [InlineData(50)]
    public void ValidPageSize_ShouldPass(int pageSize)
    {
        var dto = new NotificationQueryDto
        {
            PageSize = pageSize
        };

        Assert.Empty(Validate(dto));
    }

    [Theory]
    [InlineData(0)]
    [InlineData(-1)]
    [InlineData(5)]
    [InlineData(999)]
    [InlineData(int.MaxValue)]
    public void InvalidNotificationType_ShouldFail(int type)
    {
        var dto = new NotificationQueryDto
        {
            Type = (NotificationType)type
        };

        Assert.Contains(
            Validate(dto),
            x => x.ErrorMessage == "INVALID_NOTIFICATION_TYPE");
    }

    [Theory]
    [InlineData(NotificationType.Order)]
    [InlineData(NotificationType.Payment)]
    [InlineData(NotificationType.Promotion)]
    [InlineData(NotificationType.System)]
    public void ValidNotificationType_ShouldPass(
        NotificationType type)
    {
        var dto = new NotificationQueryDto
        {
            Type = type
        };

        Assert.Empty(Validate(dto));
    }

    [Theory]
    [InlineData(null)]
    [InlineData(true)]
    [InlineData(false)]
    public void ReadStatusFilter_ShouldBeValid(bool? isRead)
    {
        var dto = new NotificationQueryDto
        {
            IsRead = isRead
        };

        Assert.Empty(Validate(dto));
    }

    [Fact]
    public void PaginationOffsetOverflow_ShouldFail()
    {
        var dto = new NotificationQueryDto
        {
            Page = int.MaxValue,
            PageSize = 50
        };

        Assert.Contains(
            Validate(dto),
            x => x.ErrorMessage == "PAGINATION_OFFSET_TOO_LARGE");
    }

    [Fact]
    public void ResponseContract_ShouldNotExposeUserIdentity()
    {
        var dto = new NotificationDto(
            Guid.NewGuid(),
            NotificationType.Order,
            "Order confirmed",
            "Your order has been confirmed.",
            null,
            Guid.NewGuid(),
            NotificationEventKind.OrderConfirmed,
            false,
            null,
            DateTime.UtcNow);

        using var json = JsonDocument.Parse(
            JsonSerializer.Serialize(
                dto,
                new JsonSerializerOptions(
                    JsonSerializerDefaults.Web)));

        var properties = json.RootElement
            .EnumerateObject()
            .Select(x => x.Name)
            .ToArray();

        string[] expected =
        [
            "notificationId",
            "type",
            "title",
            "content",
            "targetUrl",
            "orderId",
            "eventKind",
            "isRead",
            "readAtUtc",
            "createdAtUtc"
        ];

        Assert.Equal(
            expected.OrderBy(x => x, StringComparer.Ordinal),
            properties.OrderBy(x => x, StringComparer.Ordinal));
    }

    private static List<ValidationResult> Validate(object dto)
    {
        var results = new List<ValidationResult>();

        Validator.TryValidateObject(
            dto,
            new ValidationContext(dto),
            results,
            validateAllProperties: true);

        return results;
    }
}