-- 5.12.1: read-only baseline audit. Run on FlowerShop_Test before schema changes.
SET NOCOUNT ON;
IF DB_NAME() <> N'FlowerShop_Test'
    THROW 51200, 'Use FlowerShop_Test only.', 1;
DECLARE @Notifications int = OBJECT_ID(N'dbo.Notifications', N'U');
IF @Notifications IS NULL OR OBJECT_ID(N'dbo.Users', N'U') IS NULL
   OR OBJECT_ID(N'dbo.__EFMigrationsHistory', N'U') IS NULL
    THROW 51201, 'Notifications, Users or migration history missing.', 1;
IF NOT EXISTS (SELECT 1 FROM dbo.__EFMigrationsHistory
    WHERE MigrationId = N'20261130052813_AddReviewModerationSupport')
    THROW 51202, 'Expected Review migration missing.', 1;

-- Check expected column metadata, including byte lengths for nvarchar.
DECLARE @Expected TABLE (ColumnName sysname, SqlType sysname, MaxBytes smallint, Scale tinyint, Nullable bit);
INSERT @Expected VALUES
(N'Id',N'uniqueidentifier',16,0,0), (N'UserId',N'uniqueidentifier',16,0,0),
(N'Type',N'int',4,0,0), (N'Title',N'nvarchar',400,0,0),
(N'Content',N'nvarchar',8000,0,0), (N'TargetUrl',N'nvarchar',4096,0,1),
(N'ReadAt',N'datetime2',7,3,1), (N'CreatedAt',N'datetime2',7,3,0),
(N'UpdatedAt',N'datetime2',7,3,1);
SELECT c.name, TYPE_NAME(c.user_type_id) AS SqlType, c.max_length, c.scale, c.is_nullable
FROM sys.columns c WHERE c.object_id=@Notifications ORDER BY c.column_id;
IF EXISTS (SELECT 1 FROM @Expected e WHERE NOT EXISTS (
    SELECT 1 FROM sys.columns c WHERE c.object_id=@Notifications AND c.name=e.ColumnName
    AND TYPE_NAME(c.user_type_id)=e.SqlType AND c.max_length=e.MaxBytes
    AND c.scale=e.Scale AND c.is_nullable=e.Nullable))
    THROW 51203, 'Unexpected Notification column metadata.', 1;
IF EXISTS (SELECT 1 FROM sys.columns WHERE object_id=@Notifications AND name IN (N'IsRead',N'OrderId',N'EventKind'))
    THROW 51204, 'Not the expected pre-5.12.2 schema.', 1;

IF NOT EXISTS (SELECT 1 FROM sys.indexes i JOIN sys.index_columns ic
    ON ic.object_id=i.object_id AND ic.index_id=i.index_id
    JOIN sys.columns c ON c.object_id=ic.object_id AND c.column_id=ic.column_id
    WHERE i.object_id=@Notifications AND i.is_primary_key=1 AND i.is_disabled=0
      AND ic.key_ordinal=1 AND c.name=N'Id'
      AND (SELECT COUNT(*) FROM sys.index_columns k WHERE k.object_id=i.object_id AND k.index_id=i.index_id AND k.key_ordinal>0)=1)
    THROW 51205, 'Notification primary key missing or invalid.', 1;
IF NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE parent_object_id=@Notifications
    AND name=N'CK_Notifications_Type' AND is_disabled=0 AND is_not_trusted=0)
    THROW 51206, 'Expected trusted Type constraint missing.', 1;
IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys f JOIN sys.foreign_key_columns fc ON fc.constraint_object_id=f.object_id
    JOIN sys.columns pc ON pc.object_id=fc.parent_object_id AND pc.column_id=fc.parent_column_id
    JOIN sys.columns rc ON rc.object_id=fc.referenced_object_id AND rc.column_id=fc.referenced_column_id
    WHERE f.parent_object_id=@Notifications AND f.referenced_object_id=OBJECT_ID(N'dbo.Users')
      AND pc.name=N'UserId' AND rc.name=N'Id' AND f.delete_referential_action=0
      AND f.is_disabled=0 AND f.is_not_trusted=0
      AND (SELECT COUNT(*) FROM sys.foreign_key_columns x WHERE x.constraint_object_id=f.object_id)=1)
    THROW 51207, 'Expected trusted User NO ACTION FK missing.', 1;

DECLARE @Indexes TABLE (IndexName sysname, KeysInOrder nvarchar(500), FilterDefinition nvarchar(max), IsUsable bit);
INSERT @Indexes
SELECT i.name, STRING_AGG(CONVERT(nvarchar(max),c.name),N',') WITHIN GROUP (ORDER BY ic.key_ordinal),
       i.filter_definition, CONVERT(bit,CASE WHEN i.type=2 AND i.is_disabled=0 AND i.is_hypothetical=0 AND i.is_unique=0 THEN 1 ELSE 0 END)
FROM sys.indexes i JOIN sys.index_columns ic ON ic.object_id=i.object_id AND ic.index_id=i.index_id AND ic.key_ordinal>0
JOIN sys.columns c ON c.object_id=ic.object_id AND c.column_id=ic.column_id
WHERE i.object_id=@Notifications
GROUP BY i.name,i.filter_definition,i.type,i.is_disabled,i.is_hypothetical,i.is_unique;
SELECT * FROM @Indexes ORDER BY IndexName;
IF NOT EXISTS (SELECT 1 FROM @Indexes WHERE IndexName=N'IX_Notifications_UserId_CreatedAt'
   AND KeysInOrder=N'UserId,CreatedAt' AND FilterDefinition IS NULL AND IsUsable=1)
   OR NOT EXISTS (SELECT 1 FROM @Indexes WHERE IndexName=N'IX_Notifications_Unread_UserId_CreatedAt'
   AND KeysInOrder=N'UserId,CreatedAt' AND IsUsable=1
   AND UPPER(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(FilterDefinition,N'(',N''),N')',N''),N'[',N''),N']',N''),N' ',N''))=N'READATISNULL')
    THROW 51208, 'Expected notification indexes missing or invalid.', 1;

-- Data checks; no automatic repair. Blank check covers SQL spaces, not every Unicode whitespace.
DECLARE @Checks TABLE (AuditName nvarchar(100), Violations bigint);
INSERT @Checks SELECT N'InvalidType',COUNT_BIG(*) FROM dbo.Notifications WHERE Type NOT IN (1,2,3,4);
INSERT @Checks SELECT N'InvalidIdentifiersOrOwner',COUNT_BIG(*) FROM dbo.Notifications n
LEFT JOIN dbo.Users u ON u.Id=n.UserId
WHERE u.Id IS NULL OR n.Id='00000000-0000-0000-0000-000000000000' OR n.UserId='00000000-0000-0000-0000-000000000000';
INSERT @Checks SELECT N'BlankOrOverlongContent',COUNT_BIG(*) FROM dbo.Notifications
WHERE LEN(LTRIM(RTRIM(Title)))=0 OR LEN(LTRIM(RTRIM(Content)))=0
   OR DATALENGTH(Title)>400 OR DATALENGTH(Content)>8000 OR DATALENGTH(TargetUrl)>4096;
INSERT @Checks SELECT N'InvalidTimestampOrder',COUNT_BIG(*) FROM dbo.Notifications
WHERE ReadAt<CreatedAt OR UpdatedAt<CreatedAt;
INSERT @Checks SELECT N'DisabledOrUntrustedConstraints',
    (SELECT COUNT_BIG(*) FROM sys.check_constraints WHERE parent_object_id=@Notifications AND (is_disabled=1 OR is_not_trusted=1))+
    (SELECT COUNT_BIG(*) FROM sys.foreign_keys WHERE parent_object_id=@Notifications AND (is_disabled=1 OR is_not_trusted=1));
SELECT * FROM @Checks ORDER BY AuditName;
SELECT COUNT_BIG(*) AS ExistingNotifications,
    COUNT_BIG(CASE WHEN ReadAt IS NULL THEN 1 END) AS UnreadNotifications,
    COUNT_BIG(CASE WHEN ReadAt IS NOT NULL THEN 1 END) AS ReadNotifications
FROM dbo.Notifications;
-- Informational only: simple relative-path screening is not a complete URL security validator.
SELECT COUNT_BIG(*) AS TargetsRequiringManualReview FROM dbo.Notifications
WHERE TargetUrl IS NOT NULL AND (LEFT(TargetUrl,1)<>N'/' OR LEFT(TargetUrl,2)=N'//' OR CHARINDEX(N'\',TargetUrl)>0);
IF EXISTS (SELECT 1 FROM @Checks WHERE Violations<>0)
    THROW 51209, 'Notification baseline data audit failed. Investigate without auto-repair.', 1;
SELECT N'PASS' AS NotificationBaselineResult, DB_NAME() AS DatabaseName;
