-- 5.13.4 | Read-only, representative workload, NOT a benchmark of exact EF SQL.
-- Run in SSMS against isolated FlowerShop_Test while all writers/tests are idle.
-- Optional: enable Actual Execution Plan (Ctrl+M) before executing.
-- No cache flush, index change, data modification, or production access.
SET NOCOUNT ON;
IF DB_NAME() <> N'FlowerShop_Test'
    THROW 51340, 'Use FlowerShop_Test only.', 1;

SELECT DB_NAME() AS DatabaseName, compatibility_level, is_read_committed_snapshot_on,
       snapshot_isolation_state_desc
FROM sys.databases WHERE database_id = DB_ID();
SELECT OBJECT_NAME(p.object_id) AS TableName, SUM(p.rows) AS ApproxRows
FROM sys.partitions p
WHERE p.index_id IN (0,1) AND p.object_id IN
    (OBJECT_ID(N'dbo.Products'),OBJECT_ID(N'dbo.Orders'),OBJECT_ID(N'dbo.OrderItems'),
     OBJECT_ID(N'dbo.Payments'),OBJECT_ID(N'dbo.Vouchers'),OBJECT_ID(N'dbo.Reviews'),
     OBJECT_ID(N'dbo.Notifications'))
GROUP BY p.object_id ORDER BY TableName;

-- Use nonempty fixture/staging data for meaningful observations; no IDs or PII printed here.
DECLARE @OrderUser uniqueidentifier, @NotificationUser uniqueidentifier,
        @ProductId uniqueidentifier, @VoucherId uniqueidentifier, @VoucherUser uniqueidentifier;
SELECT TOP (1) @OrderUser = UserId FROM dbo.Orders GROUP BY UserId ORDER BY COUNT_BIG(*) DESC, UserId;
SELECT TOP (1) @NotificationUser = UserId FROM dbo.Notifications GROUP BY UserId ORDER BY COUNT_BIG(*) DESC, UserId;
SELECT TOP (1) @ProductId = p.Id FROM dbo.Products p WHERE p.IsActive = 1
ORDER BY (SELECT COUNT_BIG(*) FROM dbo.Reviews r WHERE r.ProductId=p.Id AND r.Status=0) DESC, p.Id;
SELECT TOP (1) @VoucherId = VoucherId, @VoucherUser = UserId FROM dbo.Orders
WHERE VoucherId IS NOT NULL AND Status <> 5 GROUP BY VoucherId, UserId ORDER BY COUNT_BIG(*) DESC, VoucherId, UserId;

SET STATISTICS IO ON;
SET STATISTICS TIME ON;
BEGIN TRY
    IF @OrderUser IS NOT NULL
    BEGIN
        PRINT 'Order page: count + stable page + child lookups; compare with EF split query.';
        SELECT COUNT_BIG(*) AS TotalOrders FROM dbo.Orders WHERE UserId=@OrderUser;
        SELECT TOP (20) Id, Status, CreatedAt, TotalAmount FROM dbo.Orders
        WHERE UserId=@OrderUser ORDER BY CreatedAt DESC, Id DESC;
        SELECT COUNT_BIG(*) AS ItemsOnPage FROM dbo.OrderItems i JOIN
          (SELECT TOP (20) Id FROM dbo.Orders WHERE UserId=@OrderUser ORDER BY CreatedAt DESC, Id DESC) o ON o.Id=i.OrderId;
        SELECT COUNT_BIG(*) AS PaymentsOnPage FROM dbo.Payments p JOIN
          (SELECT TOP (20) Id FROM dbo.Orders WHERE UserId=@OrderUser ORDER BY CreatedAt DESC, Id DESC) o ON o.Id=p.OrderId;
    END
    ELSE PRINT 'Order workload: INCONCLUSIVE (no orders).';

    IF @NotificationUser IS NOT NULL
    BEGIN
        PRINT 'Notification unread count and page, ownership filter included.';
        SELECT COUNT_BIG(*) AS UnreadCount FROM dbo.Notifications n
        WHERE n.UserId=@NotificationUser AND n.ReadAt IS NULL AND
        (n.OrderId IS NULL OR EXISTS(SELECT 1 FROM dbo.Orders o WHERE o.Id=n.OrderId AND o.UserId=@NotificationUser));
        SELECT TOP (20) n.Id,n.[Type],n.EventKind,n.CreatedAt FROM dbo.Notifications n
        WHERE n.UserId=@NotificationUser AND n.ReadAt IS NULL AND
        (n.OrderId IS NULL OR EXISTS(SELECT 1 FROM dbo.Orders o WHERE o.Id=n.OrderId AND o.UserId=@NotificationUser))
        ORDER BY n.CreatedAt DESC,n.Id DESC;
    END
    ELSE PRINT 'Notification workload: INCONCLUSIVE (no notifications).';

    IF @ProductId IS NOT NULL
    BEGIN
        PRINT 'Public review list and rating summary for active product.';
        SELECT TOP (20) r.Id,r.Rating,r.CreatedAt FROM dbo.Reviews r
        JOIN dbo.Products p ON p.Id=r.ProductId AND p.IsActive=1
        JOIN dbo.OrderItems i ON i.Id=r.OrderItemId AND i.ProductId=r.ProductId
        JOIN dbo.Orders o ON o.Id=i.OrderId AND o.UserId=r.UserId
        WHERE r.ProductId=@ProductId AND r.Status=0 ORDER BY r.CreatedAt DESC,r.Id DESC;
        SELECT COUNT_BIG(*) AS ReviewCount,ROUND(AVG(CONVERT(decimal(18,2),r.Rating)),2) AS AverageRating
        FROM dbo.Reviews r JOIN dbo.Products p ON p.Id=r.ProductId AND p.IsActive=1
        JOIN dbo.OrderItems i ON i.Id=r.OrderItemId AND i.ProductId=r.ProductId
        JOIN dbo.Orders o ON o.Id=i.OrderId AND o.UserId=r.UserId
        WHERE r.ProductId=@ProductId AND r.Status=0;
    END
    ELSE PRINT 'Review workload: INCONCLUSIVE (no active products).';

    IF @VoucherId IS NOT NULL
    BEGIN
        PRINT 'Voucher global and customer usage counts.';
        SELECT COUNT_BIG(*) AS GlobalUsage FROM dbo.Orders WHERE VoucherId=@VoucherId AND Status<>5;
        SELECT COUNT_BIG(*) AS CustomerUsage FROM dbo.Orders WHERE VoucherId=@VoucherId AND UserId=@VoucherUser AND Status<>5;
    END
    ELSE PRINT 'Voucher workload: INCONCLUSIVE (no noncancelled voucher-linked orders).';

    PRINT 'Catalog rating aggregation: representative public rating sort; may be costly at scale.';
    WITH totals AS (
        SELECT r.ProductId,COUNT_BIG(*) AS ReviewCount,ROUND(AVG(CONVERT(decimal(18,2),r.Rating)),2) AS AverageRating
        FROM dbo.Reviews r JOIN dbo.Products p ON p.Id=r.ProductId AND p.IsActive=1
        JOIN dbo.OrderItems i ON i.Id=r.OrderItemId AND i.ProductId=r.ProductId
        JOIN dbo.Orders o ON o.Id=i.OrderId AND o.UserId=r.UserId
        WHERE r.Status=0 GROUP BY r.ProductId
    )
    SELECT TOP (20) p.Id, p.Price, t.AverageRating, COALESCE(t.ReviewCount,0) AS ReviewCount
    FROM dbo.Products p LEFT JOIN totals t ON t.ProductId=p.Id WHERE p.IsActive=1
    ORDER BY t.AverageRating DESC,p.Id DESC;
    SET STATISTICS IO OFF;
    SET STATISTICS TIME OFF;
END TRY
BEGIN CATCH
    SET STATISTICS IO OFF;
    SET STATISTICS TIME OFF;
    THROW;
END CATCH;
PRINT 'Workload completed; review actual execution plans, IO/TIME and data volume. Completion is not a performance PASS.';
