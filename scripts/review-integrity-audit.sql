-- 5.11.9 | Run on FlowerShop_Test only, with API and tests idle.
-- Read-only: table variables are used for diagnostics; no business rows are modified.
-- Run review-moderation-schema-verify.sql first.
SET NOCOUNT ON;
IF DB_NAME() <> N'FlowerShop_Test'
    THROW 51120, 'Use FlowerShop_Test only.', 1;
IF NOT EXISTS (SELECT 1 FROM dbo.__EFMigrationsHistory
    WHERE MigrationId = N'20261130052813_AddReviewModerationSupport')
    THROW 51121, 'Required review migration missing.', 1;

DECLARE @Audit TABLE (CheckName nvarchar(100) PRIMARY KEY, ViolationCount bigint NOT NULL);
-- .NET char.IsWhiteSpace characters, excluding ordinary space (already trimmed).
DECLARE @Whitespace nvarchar(30) = NCHAR(9)+NCHAR(10)+NCHAR(11)+NCHAR(12)+NCHAR(13)
    +NCHAR(133)+NCHAR(160)+NCHAR(5760)+NCHAR(8192)+NCHAR(8193)+NCHAR(8194)
    +NCHAR(8195)+NCHAR(8196)+NCHAR(8197)+NCHAR(8198)+NCHAR(8199)+NCHAR(8200)
    +NCHAR(8201)+NCHAR(8202)+NCHAR(8232)+NCHAR(8233)+NCHAR(8239)+NCHAR(8287)+NCHAR(12288);

INSERT @Audit SELECT N'Invalid rating/status/content length', COUNT_BIG(*) FROM dbo.Reviews
WHERE Rating NOT BETWEEN 1 AND 5 OR Status NOT IN (0,1,2) OR DATALENGTH(Comment)>4000
   OR DATALENGTH(ModerationReason)>1000;
INSERT @Audit SELECT N'Duplicate reviewed item', COUNT_BIG(*) FROM
    (SELECT OrderItemId FROM dbo.Reviews GROUP BY OrderItemId HAVING COUNT_BIG(*)>1) d;
INSERT @Audit SELECT N'Invalid purchase links', COUNT_BIG(*) FROM dbo.Reviews r
LEFT JOIN dbo.Users u ON u.Id=r.UserId
LEFT JOIN dbo.Products p ON p.Id=r.ProductId
LEFT JOIN dbo.OrderItems i ON i.Id=r.OrderItemId
LEFT JOIN dbo.Orders o ON o.Id=i.OrderId
WHERE u.Id IS NULL OR p.Id IS NULL OR i.Id IS NULL OR o.Id IS NULL
   OR o.UserId<>r.UserId OR i.ProductId<>r.ProductId;
INSERT @Audit SELECT N'Non-delivered reviewed purchase', COUNT_BIG(*) FROM dbo.Reviews r
JOIN dbo.OrderItems i ON i.Id=r.OrderItemId JOIN dbo.Orders o ON o.Id=i.OrderId
WHERE o.Status<>4;
INSERT @Audit SELECT N'Invalid reviewed COD payment', COUNT_BIG(*) FROM dbo.Reviews r
JOIN dbo.OrderItems i ON i.Id=r.OrderItemId JOIN dbo.Orders o ON o.Id=i.OrderId
WHERE o.TotalAmount<=0 OR (SELECT COUNT_BIG(*) FROM dbo.Payments p WHERE p.OrderId=o.Id)<>1
   OR NOT EXISTS (SELECT 1 FROM dbo.Payments p WHERE p.OrderId=o.Id AND p.Method=1
       AND p.Status=2 AND p.PaidAt IS NOT NULL AND p.Currency COLLATE Latin1_General_100_BIN2='VND'
       AND p.Amount=o.TotalAmount);
INSERT @Audit SELECT N'Invalid reviewed order items', COUNT_BIG(*) FROM dbo.Reviews r
JOIN dbo.OrderItems i ON i.Id=r.OrderItemId JOIN dbo.Orders o ON o.Id=i.OrderId
WHERE o.Subtotal<=0 OR EXISTS (SELECT 1 FROM dbo.OrderItems j WHERE j.OrderId=o.Id
    AND (j.ProductId='00000000-0000-0000-0000-000000000000' OR j.Quantity<=0 OR j.UnitPrice<=0))
 OR EXISTS (SELECT 1 FROM dbo.OrderItems j WHERE j.OrderId=o.Id GROUP BY j.ProductId HAVING COUNT_BIG(*)>1)
 OR COALESCE((SELECT SUM(CONVERT(decimal(38,2),j.UnitPrice*j.Quantity)) FROM dbo.OrderItems j WHERE j.OrderId=o.Id),0)<>o.Subtotal;
INSERT @Audit SELECT N'Invalid moderation metadata', COUNT_BIG(*) FROM dbo.Reviews r
LEFT JOIN dbo.Users m ON m.Id=r.ModeratedByUserId
WHERE (r.ModeratedAt IS NULL AND (r.ModeratedByUserId IS NOT NULL OR r.ModerationReason IS NOT NULL))
 OR (r.ModeratedAt IS NOT NULL AND r.ModeratedByUserId IS NULL)
 OR (r.ModeratedByUserId IS NOT NULL AND m.Id IS NULL)
 OR (r.Status=0 AND r.ModerationReason IS NOT NULL)
 OR (r.Status=1 AND (r.ModeratedAt IS NULL OR r.ModeratedByUserId IS NULL OR r.ModerationReason IS NULL))
 OR (r.ModerationReason IS NOT NULL AND LEN(TRIM(TRANSLATE(r.ModerationReason COLLATE Latin1_General_100_BIN2,
       @Whitespace,REPLICATE(N' ',LEN(@Whitespace)))))=0);
-- A currently inactive moderator is legitimate historical metadata. Role drift is informational.
INSERT @Audit SELECT N'Disabled or untrusted review constraints', COUNT_BIG(*) FROM
 (SELECT object_id FROM sys.check_constraints WHERE parent_object_id=OBJECT_ID(N'dbo.Reviews') AND (is_disabled=1 OR is_not_trusted=1)
  UNION ALL SELECT object_id FROM sys.foreign_keys WHERE parent_object_id=OBJECT_ID(N'dbo.Reviews') AND (is_disabled=1 OR is_not_trusted=1)) c;
SELECT CheckName, ViolationCount FROM @Audit ORDER BY CheckName;
SELECT COUNT_BIG(*) AS ModeratorRoleDriftCount FROM dbo.Reviews r JOIN dbo.Users u ON u.Id=r.ModeratedByUserId WHERE u.Role<>1;
IF EXISTS (SELECT 1 FROM @Audit WHERE ViolationCount<>0)
    THROW 51122, 'Review integrity audit failed. Investigate; do not auto-repair.', 1;
SELECT N'PASS' AS ReviewIntegrityResult, DB_NAME() AS DatabaseName;
