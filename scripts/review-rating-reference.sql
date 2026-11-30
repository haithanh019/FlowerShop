-- Read-only independent reference for comparing REST Summary and OData output.
-- Run on FlowerShop_Test with no concurrent writers. No cached rating columns exist.
SET NOCOUNT ON;
IF DB_NAME() <> N'FlowerShop_Test' THROW 51123, 'Use FlowerShop_Test only.', 1;
DECLARE @ProductId uniqueidentifier = NULL; -- optionally specify one existing product GUID
;WITH PublicReviews AS (
    SELECT r.ProductId, r.Rating FROM dbo.Reviews r
    JOIN dbo.Products p ON p.Id=r.ProductId
    JOIN dbo.OrderItems i ON i.Id=r.OrderItemId
    JOIN dbo.Orders o ON o.Id=i.OrderId
    WHERE p.IsActive=1 AND r.Status=0 AND i.ProductId=r.ProductId AND o.UserId=r.UserId
      AND (@ProductId IS NULL OR p.Id=@ProductId)
), Totals AS (
    SELECT ProductId, COUNT_BIG(*) AS ReviewCount,
        CAST(ROUND(AVG(CAST(Rating AS decimal(18,2))),2) AS decimal(3,2)) AS AverageRating,
        SUM(CONVERT(bigint,CASE WHEN Rating=1 THEN 1 ELSE 0 END)) AS OneStarCount,
        SUM(CONVERT(bigint,CASE WHEN Rating=2 THEN 1 ELSE 0 END)) AS TwoStarCount,
        SUM(CONVERT(bigint,CASE WHEN Rating=3 THEN 1 ELSE 0 END)) AS ThreeStarCount,
        SUM(CONVERT(bigint,CASE WHEN Rating=4 THEN 1 ELSE 0 END)) AS FourStarCount,
        SUM(CONVERT(bigint,CASE WHEN Rating=5 THEN 1 ELSE 0 END)) AS FiveStarCount
    FROM PublicReviews GROUP BY ProductId
)
SELECT p.Id AS ProductId, t.AverageRating, COALESCE(t.ReviewCount,0) AS ReviewCount,
       COALESCE(t.OneStarCount,0) AS OneStarCount, COALESCE(t.TwoStarCount,0) AS TwoStarCount,
       COALESCE(t.ThreeStarCount,0) AS ThreeStarCount, COALESCE(t.FourStarCount,0) AS FourStarCount,
       COALESCE(t.FiveStarCount,0) AS FiveStarCount
FROM dbo.Products p LEFT JOIN Totals t ON t.ProductId=p.Id
WHERE p.IsActive=1 AND (@ProductId IS NULL OR p.Id=@ProductId)
ORDER BY p.Id;
-- Compare a chosen product with GET /api/products/{id}/reviews/summary and
-- GET /odata/v1/Products({id}). This query is a reference, not automatic API proof.
-- Optional: enable SSMS Actual Execution Plan and SET STATISTICS IO, TIME ON for measurement.
