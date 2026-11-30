using System.ComponentModel.DataAnnotations;
using System.Text.Json;
using FlowerShop.Application.Common.Validation;
using FlowerShop.Application.DTOs.Reviews;
using FlowerShop.Domain.Enums;
using Xunit;

namespace FlowerShop.IntegrationTests.Application;

public sealed class ReviewDtoValidationTests
{
    private static readonly JsonSerializerOptions WebJson = new(JsonSerializerDefaults.Web);

    [Theory]
    [InlineData(null, "RATING_REQUIRED")]
    [InlineData(int.MinValue, "RATING_OUT_OF_RANGE")]
    [InlineData(-1, "RATING_OUT_OF_RANGE")]
    [InlineData(0, "RATING_OUT_OF_RANGE")]
    [InlineData(1, null)]
    [InlineData(2, null)]
    [InlineData(3, null)]
    [InlineData(4, null)]
    [InlineData(5, null)]
    [InlineData(6, "RATING_OUT_OF_RANGE")]
    [InlineData(int.MaxValue, "RATING_OUT_OF_RANGE")]
    public void Rating_ShouldValidateForCreateAndUpdate(int? rating, string? expected)
    {
        var create = new CreateReviewDto { OrderItemId = Guid.NewGuid(), Rating = rating };
        var update = new UpdateReviewDto { Rating = rating };
        foreach (var dto in new object[] { create, update })
        {
            if (expected is null) Assert.Empty(Validate(dto));
            else ExpectError(dto, expected, "Rating");
        }
    }

    [Fact]
    public void Create_ShouldRequireOrderItemId()
    {
        ExpectError(new CreateReviewDto { Rating = 5 }, "ORDER_ITEM_ID_REQUIRED", nameof(CreateReviewDto.OrderItemId));
        Assert.Empty(Validate(new CreateReviewDto { OrderItemId = Guid.NewGuid(), Rating = 5 }));
    }

    [Theory]
    [InlineData(null, null)]
    [InlineData("", null)]
    [InlineData("  \t\r\n ", null)]
    [InlineData("\u00A0\u2003", null)]
    [InlineData("  Hoa đẹp  ", "Hoa đẹp")]
    [InlineData("  A\nB  ", "A\nB")]
    public void Comment_ShouldNormalizeWithoutChangingInnerText(string? raw, string? expected)
    {
        Assert.Equal(expected, ReviewInputPolicy.NormalizeComment(raw));
        Assert.Empty(Validate(new CreateReviewDto { OrderItemId = Guid.NewGuid(), Rating = 5, Comment = raw }));
        Assert.Empty(Validate(new UpdateReviewDto { Rating = 5, Comment = raw }));
    }

    [Theory]
    [InlineData(1999, true)]
    [InlineData(2000, true)]
    [InlineData(2001, false)]
    public void CommentLength_ShouldBeCheckedAfterTrim(int length, bool valid)
    {
        var text = "  " + new string('a', length) + "  ";
        foreach (var dto in new object[] {
            new CreateReviewDto { OrderItemId = Guid.NewGuid(), Rating = 5, Comment = text },
            new UpdateReviewDto { Rating = 5, Comment = text } })
        {
            if (valid) Assert.Empty(Validate(dto));
            else ExpectError(dto, "COMMENT_TOO_LONG", "Comment");
        }
    }

    [Fact]
    public void CommentLength_ShouldCountUtf16CodeUnits()
    {
        var emoji = string.Concat(Enumerable.Repeat("🌹", 1000));
        Assert.Equal(2000, emoji.Length);
        Assert.Empty(Validate(new UpdateReviewDto { Rating = 5, Comment = emoji }));
        ExpectError(new UpdateReviewDto { Rating = 5, Comment = emoji + "🌹" }, "COMMENT_TOO_LONG", "Comment");
    }

    [Theory]
    [InlineData(null, "REVIEW_STATUS_REQUIRED")]
    [InlineData(-1, "REVIEW_STATUS_INVALID")]
    [InlineData(2, "REVIEW_STATUS_INVALID")]
    [InlineData(3, "REVIEW_STATUS_INVALID")]
    [InlineData(int.MaxValue, "REVIEW_STATUS_INVALID")]
    public void Moderation_ShouldRejectMissingOrForbiddenStatus(int? status, string expected)
    {
        ReviewStatus? target = status.HasValue ? (ReviewStatus)status.Value : null;
        ExpectError(new UpdateReviewStatusDto { Status = target }, expected, nameof(UpdateReviewStatusDto.Status));
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData(" \t\r\n ")]
    [InlineData("\u00A0\u2003")]
    public void Hide_ShouldRequireNonblankReason(string? reason)
    {
        ExpectError(new UpdateReviewStatusDto { Status = ReviewStatus.Hidden, ModerationReason = reason },
            "MODERATION_REASON_REQUIRED", nameof(UpdateReviewStatusDto.ModerationReason));
    }

    [Theory]
    [InlineData(499, true)]
    [InlineData(500, true)]
    [InlineData(501, false)]
    public void HideReasonLength_ShouldValidateAfterTrim(int length, bool valid)
    {
        var reason = new string('a', length);
        var dto = new UpdateReviewStatusDto { Status = ReviewStatus.Hidden, ModerationReason = "  " + reason + "  " };
        Assert.Equal(reason, ReviewInputPolicy.NormalizeModerationReason(dto.ModerationReason));
        if (valid) Assert.Empty(Validate(dto));
        else ExpectError(dto, "MODERATION_REASON_TOO_LONG", nameof(dto.ModerationReason));
    }

    [Theory]
    [InlineData(null, true)]
    [InlineData("", true)]
    [InlineData(" \t\u00A0 ", true)]
    [InlineData("Restore reason", false)]
    public void Publish_ShouldNotAcceptNonblankReason(string? reason, bool valid)
    {
        var dto = new UpdateReviewStatusDto { Status = ReviewStatus.Published, ModerationReason = reason };
        if (valid)
        {
            Assert.Empty(Validate(dto));
            Assert.Null(ReviewInputPolicy.NormalizeModerationReason(reason));
        }
        else ExpectError(dto, "MODERATION_REASON_NOT_ALLOWED", nameof(dto.ModerationReason));
    }

    [Fact]
    public void Create_ShouldReportMultipleInvalidFieldsTogether()
    {
        var dto = new CreateReviewDto { Rating = 0, Comment = new string('a', 2001) };
        var errors = Validate(dto);
        Assert.Equal(3, errors.Count);
        Assert.Contains(errors, e => e.ErrorMessage == "ORDER_ITEM_ID_REQUIRED" && e.MemberNames.Contains("OrderItemId"));
        Assert.Contains(errors, e => e.ErrorMessage == "RATING_OUT_OF_RANGE" && e.MemberNames.Contains("Rating"));
        Assert.Contains(errors, e => e.ErrorMessage == "COMMENT_TOO_LONG" && e.MemberNames.Contains("Comment"));
    }

    [Theory]
    [InlineData("{}")]
    [InlineData("{\"rating\":null}")]
    public void JsonMissingOrNullRating_ShouldFailValidation(string json)
    {
        var dto = Assert.IsType<UpdateReviewDto>(JsonSerializer.Deserialize<UpdateReviewDto>(json, WebJson));
        ExpectError(dto, "RATING_REQUIRED", nameof(dto.Rating));
    }

    [Theory]
    [InlineData("{}")]
    [InlineData("{\"status\":null}")]
    public void JsonMissingOrNullStatus_ShouldNotDefaultToPublished(string json)
    {
        var dto = Assert.IsType<UpdateReviewStatusDto>(JsonSerializer.Deserialize<UpdateReviewStatusDto>(json, WebJson));
        ExpectError(dto, "REVIEW_STATUS_REQUIRED", nameof(dto.Status));
    }

    [Fact]
    public void JsonExplicitPublished_ShouldBeValid()
    {
        var dto = Assert.IsType<UpdateReviewStatusDto>(JsonSerializer.Deserialize<UpdateReviewStatusDto>(
            """{"status":0}""", WebJson));
        Assert.Equal(ReviewStatus.Published, dto.Status);
        Assert.Empty(Validate(dto));
    }

    [Fact]
    public void JsonFractionalRating_ShouldBeRejectedByDeserializer()
    {
        Assert.Throws<JsonException>(() => JsonSerializer.Deserialize<UpdateReviewDto>("""{"rating":4.5}""", WebJson));
    }

    [Fact]
    public void RequestContracts_ShouldExposeOnlyAllowedFields()
    {
        AssertProperties<CreateReviewDto>("OrderItemId", "Rating", "Comment");
        AssertProperties<UpdateReviewDto>("Rating", "Comment");
        AssertProperties<UpdateReviewStatusDto>("Status", "ModerationReason");
    }

    [Fact]
    public void JsonForgedFields_ShouldNotBecomeWritableReviewProperties()
    {
        var itemId = Guid.NewGuid();
        var json = JsonSerializer.Serialize(new { orderItemId = itemId, rating = 5, comment = "Good",
            userId = Guid.NewGuid(), productId = Guid.NewGuid(), status = 2, moderatedByUserId = Guid.NewGuid() }, WebJson);
        var dto = Assert.IsType<CreateReviewDto>(JsonSerializer.Deserialize<CreateReviewDto>(json, WebJson));
        Assert.Equal(itemId, dto.OrderItemId);
        Assert.Equal(5, dto.Rating);
        Assert.Empty(Validate(dto));
        // Default web JSON ignores unknown members. No writable identity or status exists.
        AssertProperties<CreateReviewDto>("OrderItemId", "Rating", "Comment");
    }

    [Fact]
    public void PublicReviewContract_ShouldNotExposePrivateIdentifiersOrModerationMetadata()
    {
        AssertProperties<ReviewDto>("ReviewId", "Rating", "Comment", "ReviewerLabel", "CreatedAtUtc", "UpdatedAtUtc");
        var dto = new ReviewDto(Guid.NewGuid(), 5, "Good", "Verified buyer", DateTime.UtcNow, null);
        using var json = JsonDocument.Parse(JsonSerializer.Serialize(dto, WebJson));
        string[] expected = ["reviewId", "rating", "comment", "reviewerLabel", "createdAtUtc", "updatedAtUtc"];
        Assert.Equal(expected.OrderBy(x => x, StringComparer.Ordinal),
            json.RootElement.EnumerateObject().Select(x => x.Name).OrderBy(x => x, StringComparer.Ordinal));
    }

    private static List<ValidationResult> Validate(object dto)
    {
        var errors = new List<ValidationResult>();
        Validator.TryValidateObject(dto, new ValidationContext(dto), errors, validateAllProperties: true);
        return errors;
    }

    private static void ExpectError(object dto, string code, string member)
        => Assert.Contains(Validate(dto), e => e.ErrorMessage == code && e.MemberNames.Contains(member));

    private static void AssertProperties<T>(params string[] names)
        => Assert.Equal(names.OrderBy(x => x, StringComparer.Ordinal),
            typeof(T).GetProperties().Select(x => x.Name).OrderBy(x => x, StringComparer.Ordinal));
}
