-- 5.11.2: read-only post-migration verification. Run with API/tests idle.
SET NOCOUNT ON;
IF DB_NAME() <> N'FlowerShop_Test'
    THROW 51100, 'Use FlowerShop_Test only.', 1;
DECLARE @ReviewId int = OBJECT_ID(N'dbo.Reviews', N'U');
IF @ReviewId IS NULL OR OBJECT_ID(N'dbo.__EFMigrationsHistory', N'U') IS NULL
    THROW 51101, 'Reviews or migration history missing.', 1;
IF NOT EXISTS (SELECT 1 FROM dbo.__EFMigrationsHistory
    WHERE RIGHT(MigrationId, LEN(N'_AddReviewModerationSupport')) = N'_AddReviewModerationSupport')
    THROW 51102, 'AddReviewModerationSupport not applied.', 1;

SELECT c.name, TYPE_NAME(c.user_type_id) AS SqlType, c.max_length, c.scale,
       c.is_nullable, OBJECT_DEFINITION(c.default_object_id) AS DefaultDefinition
FROM sys.columns c WHERE c.object_id = @ReviewId ORDER BY c.column_id;
IF NOT EXISTS (SELECT 1 FROM sys.columns c WHERE c.object_id = @ReviewId AND c.name = N'Status'
    AND TYPE_NAME(c.user_type_id) = N'int' AND c.is_nullable = 0
    AND REPLACE(REPLACE(REPLACE(OBJECT_DEFINITION(c.default_object_id), N'(', N''), N')', N''), N' ', N'') = N'0')
    THROW 51103, 'Status must be NOT NULL int with default 0.', 1;
IF NOT EXISTS (SELECT 1 FROM sys.columns c WHERE c.object_id = @ReviewId AND c.name = N'ModerationReason'
    AND TYPE_NAME(c.user_type_id) = N'nvarchar' AND c.max_length = 1000 AND c.is_nullable = 1)
    OR NOT EXISTS (SELECT 1 FROM sys.columns c WHERE c.object_id = @ReviewId AND c.name = N'ModeratedAt'
    AND TYPE_NAME(c.user_type_id) = N'datetime2' AND c.scale = 3 AND c.is_nullable = 1)
    OR NOT EXISTS (SELECT 1 FROM sys.columns c WHERE c.object_id = @ReviewId AND c.name = N'ModeratedByUserId'
    AND TYPE_NAME(c.user_type_id) = N'uniqueidentifier' AND c.is_nullable = 1)
    THROW 51104, 'Moderation column metadata incorrect.', 1;

SELECT name, definition, is_disabled, is_not_trusted FROM sys.check_constraints
WHERE parent_object_id = @ReviewId;
IF (SELECT COUNT(*) FROM sys.check_constraints WHERE parent_object_id = @ReviewId
    AND is_disabled = 0 AND is_not_trusted = 0 AND name IN
    (N'CK_Reviews_Rating_Range', N'CK_Reviews_Status_Valid', N'CK_Reviews_Moderation_Metadata', N'CK_Reviews_Moderation_Status')) <> 4
    THROW 51105, 'Expected enabled and trusted checks missing.', 1;

SELECT fk.name, pc.name AS ParentColumn, OBJECT_NAME(fk.referenced_object_id) AS ReferencedTable,
       rc.name AS ReferencedColumn, fk.delete_referential_action_desc, fk.is_disabled, fk.is_not_trusted
FROM sys.foreign_keys fk
JOIN sys.foreign_key_columns fc ON fc.constraint_object_id = fk.object_id
JOIN sys.columns pc ON pc.object_id = fc.parent_object_id AND pc.column_id = fc.parent_column_id
JOIN sys.columns rc ON rc.object_id = fc.referenced_object_id AND rc.column_id = fc.referenced_column_id
WHERE fk.parent_object_id = @ReviewId;
IF (SELECT COUNT(*) FROM sys.foreign_keys fk
    JOIN sys.foreign_key_columns fc ON fc.constraint_object_id = fk.object_id
    JOIN sys.columns pc ON pc.object_id = fc.parent_object_id AND pc.column_id = fc.parent_column_id
    JOIN sys.columns rc ON rc.object_id = fc.referenced_object_id AND rc.column_id = fc.referenced_column_id
    WHERE fk.parent_object_id = @ReviewId AND fk.is_disabled = 0 AND fk.is_not_trusted = 0
      AND fk.delete_referential_action = 0 AND rc.name = N'Id'
      AND (SELECT COUNT(*) FROM sys.foreign_key_columns f2 WHERE f2.constraint_object_id = fk.object_id) = 1
      AND ((pc.name IN (N'UserId', N'ModeratedByUserId') AND fk.referenced_object_id = OBJECT_ID(N'dbo.Users'))
        OR (pc.name = N'ProductId' AND fk.referenced_object_id = OBJECT_ID(N'dbo.Products'))
        OR (pc.name = N'OrderItemId' AND fk.referenced_object_id = OBJECT_ID(N'dbo.OrderItems')))) <> 4
    THROW 51106, 'Expected four trusted NO ACTION relationships.', 1;

DECLARE @Indexes TABLE (IndexName sysname, KeysInOrder nvarchar(500), IsUnique bit, IsUsable bit);
INSERT @Indexes
SELECT i.name, STRING_AGG(CONVERT(nvarchar(max), c.name), N',') WITHIN GROUP (ORDER BY ic.key_ordinal),
       i.is_unique, CONVERT(bit, CASE WHEN i.type = 2 AND i.is_disabled = 0 AND i.is_hypothetical = 0
         AND i.has_filter = 0 THEN 1 ELSE 0 END)
FROM sys.indexes i
JOIN sys.index_columns ic ON ic.object_id = i.object_id AND ic.index_id = i.index_id AND ic.key_ordinal > 0
JOIN sys.columns c ON c.object_id = ic.object_id AND c.column_id = ic.column_id
WHERE i.object_id = @ReviewId
GROUP BY i.name, i.is_unique, i.type, i.is_disabled, i.is_hypothetical, i.has_filter;
SELECT * FROM @Indexes ORDER BY IndexName;
IF (SELECT COUNT(*) FROM @Indexes WHERE IsUsable = 1 AND
    ((IndexName = N'UX_Reviews_OrderItemId' AND KeysInOrder = N'OrderItemId' AND IsUnique = 1)
     OR (IndexName = N'IX_Reviews_ProductId_CreatedAt' AND KeysInOrder = N'ProductId,CreatedAt' AND IsUnique = 0)
     OR (IndexName = N'IX_Reviews_UserId_CreatedAt' AND KeysInOrder = N'UserId,CreatedAt' AND IsUnique = 0)
     OR (IndexName = N'IX_Reviews_ModeratedByUserId' AND KeysInOrder = N'ModeratedByUserId' AND IsUnique = 0)
     OR (IndexName = N'IX_Reviews_ProductId_Status_CreatedAt_Id' AND KeysInOrder = N'ProductId,Status,CreatedAt,Id' AND IsUnique = 0))) <> 5
    THROW 51107, 'Expected indexes or key order missing.', 1;

-- Data checks are read-only and include soft-deleted history.
-- Status 4 = Delivered; COD = 1, Paid = 2.
-- Dynamic SQL permits readable schema errors even before new columns exist.
DECLARE @Violations bigint;
EXEC sys.sp_executesql N'
SELECT @n = COUNT_BIG(*) FROM dbo.Reviews r
LEFT JOIN dbo.OrderItems oi ON oi.Id = r.OrderItemId
LEFT JOIN dbo.Orders o ON o.Id = oi.OrderId
WHERE oi.Id IS NULL OR o.Id IS NULL OR o.UserId <> r.UserId OR oi.ProductId <> r.ProductId
   OR o.Status <> 4 OR r.Rating NOT BETWEEN 1 AND 5
   OR (SELECT COUNT_BIG(*) FROM dbo.Payments p WHERE p.OrderId = o.Id) <> 1
   OR NOT EXISTS (SELECT 1 FROM dbo.Payments p WHERE p.OrderId = o.Id AND p.Method = 1
        AND p.Status = 2 AND p.PaidAt IS NOT NULL AND p.Currency = N''VND''
        AND p.Amount = o.TotalAmount AND o.TotalAmount > 0)
   OR r.Status NOT IN (0,1,2)
   OR (r.ModeratedAt IS NULL AND (r.ModeratedByUserId IS NOT NULL OR r.ModerationReason IS NOT NULL))
   OR (r.ModeratedAt IS NOT NULL AND r.ModeratedByUserId IS NULL)
   OR (r.Status = 0 AND r.ModerationReason IS NOT NULL)
   OR (r.Status = 1 AND (r.ModeratedAt IS NULL OR r.ModeratedByUserId IS NULL OR r.ModerationReason IS NULL
       OR LEN(LTRIM(RTRIM(r.ModerationReason))) = 0))
   OR (r.Status = 2 AND r.ModerationReason IS NOT NULL AND LEN(LTRIM(RTRIM(r.ModerationReason))) = 0);',
    N'@n bigint OUTPUT', @n = @Violations OUTPUT;
SELECT @Violations AS ReviewViolationCount;
IF @Violations <> 0 THROW 51108, 'Review data audit failed; investigate without auto-repair.', 1;
SELECT N'PASS' AS SchemaAndDataResult, DB_NAME() AS DatabaseName;
