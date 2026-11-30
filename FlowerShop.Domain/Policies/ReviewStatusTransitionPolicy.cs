using FlowerShop.Domain.Enums;

namespace FlowerShop.Domain.Policies;

// Status/role policy only. Services must also enforce active actors,
// ownership, verified purchase, input validation and transactional locking.
public static class ReviewStatusTransitionPolicy
{
    public static bool CanTransition(
        ReviewStatus current,
        ReviewStatus next,
        UserRole actor)
        => actor switch
        {
            UserRole.Customer =>
                current is (ReviewStatus.Published or ReviewStatus.Hidden) &&
                next == ReviewStatus.Deleted,
            UserRole.Admin => (current, next) switch
            {
                (ReviewStatus.Published, ReviewStatus.Hidden) => true,
                (ReviewStatus.Hidden, ReviewStatus.Published) => true,
                _ => false
            },
            _ => false
        };

    public static bool CanEdit(ReviewStatus current, UserRole actor)
        => actor == UserRole.Customer &&
           current is (ReviewStatus.Published or ReviewStatus.Hidden);

    // The query must also enforce public product visibility.
    public static bool IsPublished(ReviewStatus status)
        => status == ReviewStatus.Published;
}
