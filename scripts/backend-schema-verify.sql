-- 5.13.2 | Read-only catalog audit. SQL Server 2022. Run on isolated FlowerShop_Test.
-- Table variables hold diagnostics; no schema or business data changes.
SET NOCOUNT ON;
IF DB_NAME() <> N'FlowerShop_Test' THROW 51320, 'Use FlowerShop_Test only.', 1;
IF OBJECT_ID(N'dbo.__EFMigrationsHistory', N'U') IS NULL THROW 51321, 'Migration history missing.', 1;
DECLARE @issues TABLE (CheckName nvarchar(80), ObjectName nvarchar(300));
DECLARE @tables TABLE (TableName sysname PRIMARY KEY);
INSERT @tables VALUES
(N'CartItems'),
(N'Carts'),
(N'Categories'),
(N'Notifications'),
(N'OrderItems'),
(N'Orders'),
(N'Payments'),
(N'ProductImages'),
(N'Products'),
(N'Reviews'),
(N'UserAddresses'),
(N'Users'),
(N'Vouchers');
DECLARE @migrations TABLE (MigrationId nvarchar(150) PRIMARY KEY);
INSERT @migrations VALUES
(N'20261108155036_InitialCreate'),
(N'20261117124704_AddCheckoutRequestFingerprint'),
(N'20261124130728_AddVoucherUsageCompositeIndex'),
(N'20261130052813_AddReviewModerationSupport'),
(N'20261130102622_AddNotificationOrderEventSupport');
INSERT @issues SELECT N'Missing migration', m.MigrationId FROM @migrations m
WHERE NOT EXISTS (SELECT 1 FROM dbo.__EFMigrationsHistory h WHERE h.MigrationId=m.MigrationId);
INSERT @issues SELECT N'Unexpected migration', h.MigrationId FROM dbo.__EFMigrationsHistory h
WHERE NOT EXISTS (SELECT 1 FROM @migrations m WHERE m.MigrationId=h.MigrationId);
INSERT @issues SELECT N'Missing table', t.TableName FROM @tables t
WHERE OBJECT_ID(N'dbo.'+t.TableName, N'U') IS NULL;
INSERT @issues SELECT N'Invalid primary key', t.TableName FROM @tables t
WHERE NOT EXISTS (SELECT 1 FROM sys.key_constraints k
 JOIN sys.indexes i ON i.object_id=k.parent_object_id AND i.index_id=k.unique_index_id
 JOIN sys.index_columns ic ON ic.object_id=i.object_id AND ic.index_id=i.index_id AND ic.key_ordinal=1
 JOIN sys.columns c ON c.object_id=ic.object_id AND c.column_id=ic.column_id
 WHERE k.parent_object_id=OBJECT_ID(N'dbo.'+t.TableName) AND k.type='PK'
 AND i.is_disabled=0 AND i.is_unique=1 AND c.name=N'Id' AND c.is_nullable=0
 AND (SELECT COUNT(*) FROM sys.index_columns kic WHERE kic.object_id=i.object_id AND kic.index_id=i.index_id AND kic.key_ordinal>0)=1);

DECLARE @indexes TABLE (TableName sysname, IndexName sysname, KeyColumns nvarchar(300), IsUnique bit, FilterKey nvarchar(300) NULL);
INSERT @indexes VALUES
(N'Carts', N'UX_Carts_UserId', N'UserId', 1, NULL),
(N'CartItems', N'IX_CartItems_ProductId', N'ProductId', 0, NULL),
(N'CartItems', N'UX_CartItems_CartId_ProductId', N'CartId,ProductId', 1, NULL),
(N'Categories', N'UX_Categories_Slug', N'Slug', 1, NULL),
(N'Notifications', N'UX_Notifications_OrderId_EventKind', N'OrderId,EventKind', 1, N'orderidisnotnullandeventkindisnotnull'),
(N'Notifications', N'IX_Notifications_Unread_UserId_CreatedAt', N'UserId,CreatedAt', 0, N'readatisnull'),
(N'Notifications', N'IX_Notifications_UserId_CreatedAt', N'UserId,CreatedAt', 0, NULL),
(N'Orders', N'UX_Orders_OrderCode', N'OrderCode', 1, NULL),
(N'Orders', N'IX_Orders_VoucherId', N'VoucherId', 0, NULL),
(N'Orders', N'IX_Orders_UserId_CreatedAt', N'UserId,CreatedAt', 0, NULL),
(N'Orders', N'IX_Orders_VoucherId_UserId_Status', N'VoucherId,UserId,Status', 0, NULL),
(N'OrderItems', N'IX_OrderItems_ProductId', N'ProductId', 0, NULL),
(N'OrderItems', N'UX_OrderItems_OrderId_ProductId', N'OrderId,ProductId', 1, NULL),
(N'Payments', N'UX_Payments_Method_TransactionId', N'Method,ProviderTransactionId', 1, N'providertransactionidisnotnull'),
(N'Payments', N'IX_Payments_OrderId_CreatedAt', N'OrderId,CreatedAt', 0, NULL),
(N'Payments', N'UX_Payments_OneSettledPerOrder', N'OrderId', 1, N'statusin2,5'),
(N'Products', N'IX_Products_CategoryId', N'CategoryId', 0, NULL),
(N'Products', N'UX_Products_Slug', N'Slug', 1, NULL),
(N'ProductImages', N'IX_ProductImages_ProductId_SortOrder', N'ProductId,SortOrder', 0, NULL),
(N'ProductImages', N'UX_ProductImages_OnePrimary', N'ProductId', 1, N'isprimary=1'),
(N'Reviews', N'IX_Reviews_ModeratedByUserId', N'ModeratedByUserId', 0, NULL),
(N'Reviews', N'UX_Reviews_OrderItemId', N'OrderItemId', 1, NULL),
(N'Reviews', N'IX_Reviews_ProductId_CreatedAt', N'ProductId,CreatedAt', 0, NULL),
(N'Reviews', N'IX_Reviews_UserId_CreatedAt', N'UserId,CreatedAt', 0, NULL),
(N'Reviews', N'IX_Reviews_ProductId_Status_CreatedAt_Id', N'ProductId,Status,CreatedAt,Id', 0, NULL),
(N'Users', N'UX_Users_Email', N'Email', 1, NULL),
(N'UserAddresses', N'IX_UserAddresses_UserId', N'UserId', 0, NULL),
(N'UserAddresses', N'UX_UserAddresses_OneDefault', N'UserId', 1, N'isdefault=1'),
(N'Vouchers', N'UX_Vouchers_Code', N'Code', 1, NULL),
(N'Vouchers', N'IX_Vouchers_IsActive_StartAt_EndAt', N'IsActive,StartAt,EndAt', 0, NULL);
-- SQL Server may add brackets and parentheses to simple filter predicates.
-- Only the reviewed simple filters are normalized here. Inspect the raw definitions below.
INSERT @issues
SELECT N'Missing or different index', e.TableName+N'.'+e.IndexName
FROM @indexes e
WHERE NOT EXISTS (
 SELECT 1 FROM sys.indexes i
 CROSS APPLY (SELECT STRING_AGG(CONVERT(nvarchar(max), c.name), N',') WITHIN GROUP (ORDER BY ic.key_ordinal) AS KeysInOrder,
              SUM(CONVERT(int,ic.is_descending_key)) AS DescendingCount
              FROM sys.index_columns ic JOIN sys.columns c ON c.object_id=ic.object_id AND c.column_id=ic.column_id
              WHERE ic.object_id=i.object_id AND ic.index_id=i.index_id AND ic.key_ordinal>0) k
 CROSS APPLY (SELECT LOWER(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(i.filter_definition,N'[',N''),N']',N''),N'(',N''),N')',N''),N' ',N''),CHAR(9),N''),CHAR(13),N''),CHAR(10),N'')) AS Normalized) f
 WHERE i.object_id=OBJECT_ID(N'dbo.'+e.TableName) AND i.name=e.IndexName
 AND i.is_unique=e.IsUnique AND i.is_disabled=0 AND i.is_hypothetical=0 AND i.type=2
 AND i.ignore_dup_key=0 AND k.KeysInOrder=e.KeyColumns AND k.DescendingCount=0
 AND ((e.FilterKey IS NULL AND i.has_filter=0) OR (e.FilterKey IS NOT NULL AND i.has_filter=1 AND
   (f.Normalized=e.FilterKey OR (e.FilterKey=N'statusin2,5' AND f.Normalized IN (N'status=2orstatus=5',N'status=5orstatus=2',N'statusin5,2'))
    OR (e.FilterKey=N'orderidisnotnullandeventkindisnotnull' AND f.Normalized=N'eventkindisnotnullandorderidisnotnull')))));

DECLARE @fks TABLE (ChildTable sysname, ParentTable sysname, ChildColumn sysname, DeleteAction tinyint);
INSERT @fks VALUES
(N'Carts', N'Users', N'UserId', 0),
(N'CartItems', N'Carts', N'CartId', 1),
(N'CartItems', N'Products', N'ProductId', 0),
(N'Notifications', N'Orders', N'OrderId', 0),
(N'Notifications', N'Users', N'UserId', 0),
(N'Orders', N'Users', N'UserId', 0),
(N'Orders', N'Vouchers', N'VoucherId', 0),
(N'OrderItems', N'Orders', N'OrderId', 0),
(N'OrderItems', N'Products', N'ProductId', 0),
(N'Payments', N'Orders', N'OrderId', 0),
(N'Products', N'Categories', N'CategoryId', 0),
(N'ProductImages', N'Products', N'ProductId', 0),
(N'Reviews', N'Users', N'ModeratedByUserId', 0),
(N'Reviews', N'OrderItems', N'OrderItemId', 0),
(N'Reviews', N'Products', N'ProductId', 0),
(N'Reviews', N'Users', N'UserId', 0),
(N'UserAddresses', N'Users', N'UserId', 0);
INSERT @issues SELECT N'Missing or different FK', e.ChildTable+N'.'+e.ChildColumn+N' -> '+e.ParentTable
FROM @fks e WHERE NOT EXISTS (
 SELECT 1 FROM sys.foreign_keys f
 JOIN sys.foreign_key_columns fc ON fc.constraint_object_id=f.object_id
 JOIN sys.columns c ON c.object_id=fc.parent_object_id AND c.column_id=fc.parent_column_id
 JOIN sys.columns p ON p.object_id=fc.referenced_object_id AND p.column_id=fc.referenced_column_id
 WHERE f.parent_object_id=OBJECT_ID(N'dbo.'+e.ChildTable) AND f.referenced_object_id=OBJECT_ID(N'dbo.'+e.ParentTable)
 AND c.name=e.ChildColumn AND p.name=N'Id' AND f.delete_referential_action=e.DeleteAction
 AND f.update_referential_action=0 AND f.is_disabled=0 AND f.is_not_trusted=0 AND f.is_not_for_replication=0
 AND (SELECT COUNT(*) FROM sys.foreign_key_columns x WHERE x.constraint_object_id=f.object_id)=1);
INSERT @issues SELECT N'Unexpected FK or extra FK', f.name FROM sys.foreign_keys f
JOIN @tables t ON f.parent_object_id=OBJECT_ID(N'dbo.'+t.TableName)
WHERE NOT EXISTS (SELECT 1 FROM @fks e JOIN sys.foreign_key_columns fc ON fc.constraint_object_id=f.object_id
 JOIN sys.columns c ON c.object_id=fc.parent_object_id AND c.column_id=fc.parent_column_id
 WHERE t.TableName=e.ChildTable AND f.referenced_object_id=OBJECT_ID(N'dbo.'+e.ParentTable) AND c.name=e.ChildColumn);
IF (SELECT COUNT(*) FROM sys.foreign_keys f JOIN @tables t ON f.parent_object_id=OBJECT_ID(N'dbo.'+t.TableName)) <> (SELECT COUNT(*) FROM @fks)
 INSERT @issues VALUES (N'FK count mismatch',N'All reviewed tables');

DECLARE @checks TABLE (TableName sysname, ConstraintName sysname);
INSERT @checks VALUES
(N'CartItems', N'CK_CartItems_Quantity_Positive'),
(N'Notifications', N'CK_Notifications_OrderEvent'),
(N'Notifications', N'CK_Notifications_Type'),
(N'Orders', N'CK_Orders_Amounts_NonNegative'),
(N'Orders', N'CK_Orders_Discount_Valid'),
(N'Orders', N'CK_Orders_Status_Valid'),
(N'Orders', N'CK_Orders_Total_Valid'),
(N'OrderItems', N'CK_OrderItems_Quantity_Positive'),
(N'OrderItems', N'CK_OrderItems_UnitPrice_Positive'),
(N'Payments', N'CK_Payments_Amount_Positive'),
(N'Payments', N'CK_Payments_Method_Valid'),
(N'Payments', N'CK_Payments_Status_Valid'),
(N'Products', N'CK_Products_Price_Positive'),
(N'Products', N'CK_Products_Stock_NonNegative'),
(N'ProductImages', N'CK_ProductImages_SortOrder_NonNegative'),
(N'Reviews', N'CK_Reviews_Moderation_Metadata'),
(N'Reviews', N'CK_Reviews_Moderation_Status'),
(N'Reviews', N'CK_Reviews_Rating_Range'),
(N'Reviews', N'CK_Reviews_Status_Valid'),
(N'Users', N'CK_Users_Role_Valid'),
(N'Vouchers', N'CK_Vouchers_DateRange'),
(N'Vouchers', N'CK_Vouchers_DiscountType'),
(N'Vouchers', N'CK_Vouchers_DiscountValue'),
(N'Vouchers', N'CK_Vouchers_MaxDiscountAmount'),
(N'Vouchers', N'CK_Vouchers_MinOrderAmount'),
(N'Vouchers', N'CK_Vouchers_PerUserLimit'),
(N'Vouchers', N'CK_Vouchers_UsageLimit'),
(N'Vouchers', N'CK_Vouchers_UsedCount'),
(N'Vouchers', N'CK_Vouchers_UsedCount_Limit');
INSERT @issues SELECT N'Missing/disabled/untrusted CHECK', e.TableName+N'.'+e.ConstraintName FROM @checks e
WHERE NOT EXISTS (SELECT 1 FROM sys.check_constraints c WHERE c.parent_object_id=OBJECT_ID(N'dbo.'+e.TableName)
 AND c.name=e.ConstraintName AND c.is_disabled=0 AND c.is_not_trusted=0 AND c.is_not_for_replication=0);
INSERT @issues SELECT N'Unexpected/disabled/untrusted CHECK', c.name FROM sys.check_constraints c
JOIN @tables t ON c.parent_object_id=OBJECT_ID(N'dbo.'+t.TableName)
WHERE c.is_disabled=1 OR c.is_not_trusted=1 OR NOT EXISTS (SELECT 1 FROM @checks e WHERE e.TableName=t.TableName AND e.ConstraintName=c.name);

SELECT MigrationId, ProductVersion FROM dbo.__EFMigrationsHistory ORDER BY MigrationId;
SELECT t.TableName, c.name AS ConstraintName, c.definition AS CheckDefinition FROM @tables t
JOIN sys.check_constraints c ON c.parent_object_id=OBJECT_ID(N'dbo.'+t.TableName) ORDER BY t.TableName,c.name;
SELECT e.TableName,i.name AS IndexName,i.filter_definition FROM @indexes e JOIN sys.indexes i
ON i.object_id=OBJECT_ID(N'dbo.'+e.TableName) AND i.name=e.IndexName WHERE i.has_filter=1 ORDER BY e.TableName,i.name;
SELECT t.TableName, c.name AS ColumnName, d.definition AS DefaultDefinition
FROM @tables t JOIN sys.default_constraints d ON d.parent_object_id=OBJECT_ID(N'dbo.'+t.TableName)
JOIN sys.columns c ON c.object_id=d.parent_object_id AND c.column_id=d.parent_column_id ORDER BY t.TableName,c.name;
-- Extra indexes/tables are informational; review unexpected objects before release.
SELECT s.name AS SchemaName,t.name AS UnreviewedTable FROM sys.tables t JOIN sys.schemas s ON s.schema_id=t.schema_id
WHERE t.is_ms_shipped=0 AND NOT (s.name=N'dbo' AND (t.name=N'__EFMigrationsHistory' OR EXISTS (SELECT 1 FROM @tables e WHERE e.TableName=t.name)));
SELECT t.TableName,i.name AS UnreviewedIndex FROM @tables t JOIN sys.indexes i ON i.object_id=OBJECT_ID(N'dbo.'+t.TableName)
WHERE i.index_id>0 AND i.is_primary_key=0 AND NOT EXISTS (SELECT 1 FROM @indexes e WHERE e.TableName=t.TableName AND e.IndexName=i.name);
SELECT CheckName,ObjectName FROM @issues ORDER BY CheckName,ObjectName;
SELECT (SELECT COUNT(*) FROM @tables) AS ExpectedTables,(SELECT COUNT(*) FROM @indexes) AS ExpectedIndexes,
 (SELECT COUNT(*) FROM @fks) AS ExpectedForeignKeys,(SELECT COUNT(*) FROM @checks) AS ExpectedCheckConstraints,
 (SELECT COUNT(*) FROM @issues) AS Violations;
IF EXISTS (SELECT 1 FROM @issues) THROW 51322, 'Backend schema audit failed. Investigate; do not auto-repair.', 1;
SELECT N'PASS' AS BackendSchemaResult,DB_NAME() AS DatabaseName;
