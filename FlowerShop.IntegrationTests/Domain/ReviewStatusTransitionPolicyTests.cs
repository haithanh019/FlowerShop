using FlowerShop.Domain.Entities;
using FlowerShop.Domain.Enums;
using FlowerShop.Domain.Policies;
using Xunit;

namespace FlowerShop.IntegrationTests.Domain;

public sealed class ReviewStatusTransitionPolicyTests
{
    [Theory]
    [InlineData(ReviewStatus.Published, ReviewStatus.Published, UserRole.Customer, false)]
    [InlineData(ReviewStatus.Published, ReviewStatus.Hidden, UserRole.Customer, false)]
    [InlineData(ReviewStatus.Published, ReviewStatus.Deleted, UserRole.Customer, true)]
    [InlineData(ReviewStatus.Hidden, ReviewStatus.Published, UserRole.Customer, false)]
    [InlineData(ReviewStatus.Hidden, ReviewStatus.Hidden, UserRole.Customer, false)]
    [InlineData(ReviewStatus.Hidden, ReviewStatus.Deleted, UserRole.Customer, true)]
    [InlineData(ReviewStatus.Deleted, ReviewStatus.Published, UserRole.Customer, false)]
    [InlineData(ReviewStatus.Deleted, ReviewStatus.Hidden, UserRole.Customer, false)]
    [InlineData(ReviewStatus.Deleted, ReviewStatus.Deleted, UserRole.Customer, false)]
    [InlineData(ReviewStatus.Published, ReviewStatus.Published, UserRole.Admin, false)]
    [InlineData(ReviewStatus.Published, ReviewStatus.Hidden, UserRole.Admin, true)]
    [InlineData(ReviewStatus.Published, ReviewStatus.Deleted, UserRole.Admin, false)]
    [InlineData(ReviewStatus.Hidden, ReviewStatus.Published, UserRole.Admin, true)]
    [InlineData(ReviewStatus.Hidden, ReviewStatus.Hidden, UserRole.Admin, false)]
    [InlineData(ReviewStatus.Hidden, ReviewStatus.Deleted, UserRole.Admin, false)]
    [InlineData(ReviewStatus.Deleted, ReviewStatus.Published, UserRole.Admin, false)]
    [InlineData(ReviewStatus.Deleted, ReviewStatus.Hidden, UserRole.Admin, false)]
    [InlineData(ReviewStatus.Deleted, ReviewStatus.Deleted, UserRole.Admin, false)]
    [InlineData((ReviewStatus)999, ReviewStatus.Hidden, UserRole.Admin, false)]
    [InlineData(ReviewStatus.Published, (ReviewStatus)999, UserRole.Admin, false)]
    [InlineData(ReviewStatus.Published, ReviewStatus.Deleted, (UserRole)999, false)]
    [InlineData((ReviewStatus)999, ReviewStatus.Deleted, UserRole.Customer, false)]
    public void Transition_ShouldMatchRoleAndStatus(
        ReviewStatus current, ReviewStatus next, UserRole actor, bool expected)
        => Assert.Equal(expected, ReviewStatusTransitionPolicy.CanTransition(current, next, actor));

    [Theory]
    [InlineData(ReviewStatus.Published, UserRole.Customer, true)]
    [InlineData(ReviewStatus.Hidden, UserRole.Customer, true)]
    [InlineData(ReviewStatus.Deleted, UserRole.Customer, false)]
    [InlineData(ReviewStatus.Published, UserRole.Admin, false)]
    [InlineData(ReviewStatus.Hidden, UserRole.Admin, false)]
    [InlineData(ReviewStatus.Deleted, UserRole.Admin, false)]
    [InlineData((ReviewStatus)999, UserRole.Customer, false)]
    [InlineData(ReviewStatus.Published, (UserRole)999, false)]
    public void Edit_ShouldRequireCustomerAndNonDeletedStatus(
        ReviewStatus status, UserRole actor, bool expected)
        => Assert.Equal(expected, ReviewStatusTransitionPolicy.CanEdit(status, actor));

    [Theory]
    [InlineData(ReviewStatus.Published, true)]
    [InlineData(ReviewStatus.Hidden, false)]
    [InlineData(ReviewStatus.Deleted, false)]
    [InlineData((ReviewStatus)999, false)]
    public void Published_ShouldBeTheOnlyPublicStatus(ReviewStatus status, bool expected)
        => Assert.Equal(expected, ReviewStatusTransitionPolicy.IsPublished(status));

    [Fact]
    public void NewReview_ShouldDefaultToPublishedWithoutModeration()
    {
        var review = new Review();
        Assert.Equal(ReviewStatus.Published, review.Status);
        Assert.Null(review.ModerationReason);
        Assert.Null(review.ModeratedAt);
        Assert.Null(review.ModeratedByUserId);
        Assert.Null(review.ModeratedByUser);
    }
}
