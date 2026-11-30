namespace FlowerShop.Application.DTOs.Reviews;

// Shared REST page contract. Queries validate paging and use stable ordering.
public sealed record ReviewPageDto<T>(
    IReadOnlyList<T> Items,
    int Page,
    int PageSize,
    int TotalCount,
    int TotalPages);
