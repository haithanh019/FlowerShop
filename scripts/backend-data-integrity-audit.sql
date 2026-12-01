-- 5.13.2 | Read-only cross-module checks, SQL Server 2022.
-- Run AFTER backend-schema-verify.sql; stop API/tests and select FlowerShop_Test.
SET NOCOUNT ON;
IF DB_NAME() <> N'FlowerShop_Test' THROW 51323, 'Use FlowerShop_Test only.', 1;
IF COL_LENGTH(N'dbo.Orders',N'CheckoutRequestFingerprint') IS NULL OR COL_LENGTH(N'dbo.Notifications',N'EventKind') IS NULL
    THROW 51324, 'Required schema missing. Run schema verification first.', 1;
DECLARE @checks TABLE (CheckName nvarchar(120) PRIMARY KEY, Violations bigint NOT NULL);
DECLARE @review TABLE (CheckName nvarchar(120) PRIMARY KEY, Observations bigint NOT NULL);

-- Constraints protect many of these invariants; independent counts detect corrupted data.
INSERT @checks SELECT N'Duplicate normalized emails', COUNT_BIG(*) FROM (
 SELECT UPPER(LTRIM(RTRIM(Email))) AS Normalized FROM dbo.Users GROUP BY UPPER(LTRIM(RTRIM(Email))) HAVING COUNT_BIG(*)>1) d;
INSERT @checks SELECT N'Blank email or invalid user role', COUNT_BIG(*) FROM dbo.Users
 WHERE LEN(LTRIM(RTRIM(Email)))=0 OR Role NOT IN (0,1);
INSERT @checks SELECT N'Duplicate default addresses', COUNT_BIG(*) FROM (
 SELECT UserId FROM dbo.UserAddresses WHERE IsDefault=1 GROUP BY UserId HAVING COUNT_BIG(*)>1) d;
INSERT @review SELECT N'Address owners with no default', COUNT_BIG(*) FROM (
 SELECT UserId FROM dbo.UserAddresses GROUP BY UserId HAVING MAX(CONVERT(int,IsDefault))=0) d;
INSERT @review SELECT N'Invalid stored address country code', COUNT_BIG(*) FROM dbo.UserAddresses
 WHERE DATALENGTH(CountryCode)<>2 OR CountryCode COLLATE Latin1_General_100_BIN2 LIKE '%[^A-Z]%';
INSERT @checks SELECT N'Invalid product price or stock', COUNT_BIG(*) FROM dbo.Products WHERE Price<=0 OR StockQuantity<0;
INSERT @checks SELECT N'Duplicate primary product images', COUNT_BIG(*) FROM (
 SELECT ProductId FROM dbo.ProductImages WHERE IsPrimary=1 GROUP BY ProductId HAVING COUNT_BIG(*)>1) d;
INSERT @checks SELECT N'Invalid image sort order', COUNT_BIG(*) FROM dbo.ProductImages WHERE SortOrder<0;
INSERT @checks SELECT N'Duplicate customer carts', COUNT_BIG(*) FROM (
 SELECT UserId FROM dbo.Carts GROUP BY UserId HAVING COUNT_BIG(*)>1) d;
INSERT @checks SELECT N'Duplicate cart product groups', COUNT_BIG(*) FROM (
 SELECT CartId,ProductId FROM dbo.CartItems GROUP BY CartId,ProductId HAVING COUNT_BIG(*)>1) d;
INSERT @checks SELECT N'Invalid cart quantity', COUNT_BIG(*) FROM dbo.CartItems WHERE Quantity<=0;
-- Cart products that become inactive/out of stock are allowed: checkout revalidates.
INSERT @review SELECT N'Cart lines currently inactive or insufficient stock', COUNT_BIG(*)
 FROM dbo.CartItems ci JOIN dbo.Products p ON p.Id=ci.ProductId WHERE p.IsActive=0 OR p.StockQuantity<ci.Quantity;

-- Existing order/voucher gates audit genuine fingerprint checkout and all voucher-linked orders.
-- Legacy orders without either marker are not assumed to have complete COD snapshots.
INSERT @checks SELECT N'Invalid order amount or status', COUNT_BIG(*) FROM dbo.Orders
 WHERE Subtotal<0 OR ShippingFee<0 OR DiscountAmount<0 OR DiscountAmount>Subtotal OR TotalAmount<0
    OR TotalAmount<>Subtotal+ShippingFee-DiscountAmount OR Status NOT IN (0,1,2,3,4,5);
INSERT @checks SELECT N'Invalid checkout fingerprint format', COUNT_BIG(*) FROM dbo.Orders
 WHERE CheckoutRequestFingerprint IS NOT NULL AND (DATALENGTH(CheckoutRequestFingerprint)<>64
 OR CheckoutRequestFingerprint COLLATE Latin1_General_100_BIN2 LIKE '%[^0123456789abcdefABCDEF]%');
INSERT @checks SELECT N'Invalid checkout or voucher order item snapshot', COUNT_BIG(*) FROM dbo.Orders o
 OUTER APPLY (SELECT COUNT_BIG(*) AS ItemCount, COUNT_BIG(DISTINCT i.ProductId) AS ProductCount,
 SUM(CONVERT(decimal(28,2),i.UnitPrice)*i.Quantity) AS ActualSubtotal,
 COUNT_BIG(CASE WHEN i.Quantity<=0 OR i.UnitPrice<=0 THEN 1 END) AS InvalidCount
 FROM dbo.OrderItems i WHERE i.OrderId=o.Id) a
 WHERE (o.CheckoutRequestFingerprint IS NOT NULL OR o.VoucherId IS NOT NULL)
 AND (o.Subtotal<=0 OR o.TotalAmount<=0 OR a.ItemCount=0 OR a.ItemCount<>a.ProductCount OR a.InvalidCount>0 OR a.ActualSubtotal<>o.Subtotal);
INSERT @checks SELECT N'Invalid checkout or voucher COD payment lifecycle', COUNT_BIG(*) FROM dbo.Orders o
 OUTER APPLY (SELECT COUNT_BIG(*) AS PaymentCount FROM dbo.Payments p WHERE p.OrderId=o.Id) a
 WHERE (o.CheckoutRequestFingerprint IS NOT NULL OR o.VoucherId IS NOT NULL) AND (a.PaymentCount<>1 OR NOT EXISTS (
 SELECT 1 FROM dbo.Payments p WHERE p.OrderId=o.Id AND p.Method=1 AND p.Currency COLLATE Latin1_General_100_BIN2='VND'
 AND p.Amount=o.TotalAmount AND p.Amount>0 AND (
 (o.Status IN (0,1,2) AND p.Status=0 AND p.PaidAt IS NULL)
 OR (o.Status=3 AND ((p.Status=0 AND p.PaidAt IS NULL) OR (p.Status=2 AND p.PaidAt IS NOT NULL)))
 OR (o.Status=4 AND p.Status=2 AND p.PaidAt IS NOT NULL)
 OR (o.Status=5 AND p.Status=4 AND p.PaidAt IS NULL))));
INSERT @checks SELECT N'Invalid voucher discount link', COUNT_BIG(*) FROM dbo.Orders
 WHERE (VoucherId IS NULL AND DiscountAmount<>0) OR (VoucherId IS NOT NULL AND DiscountAmount<=0);
INSERT @checks SELECT N'Voucher usage counter mismatch', COUNT_BIG(*) FROM dbo.Vouchers v
 OUTER APPLY (SELECT COUNT_BIG(*) AS ActualCount FROM dbo.Orders o WHERE o.VoucherId=v.Id AND o.Status<>5) a
 WHERE v.UsedCount<>a.ActualCount;
INSERT @checks SELECT N'Voucher per-user usage exceeded', COUNT_BIG(*) FROM (
 SELECT VoucherId,UserId,COUNT_BIG(*) AS Uses FROM dbo.Orders WHERE VoucherId IS NOT NULL AND Status<>5 GROUP BY VoucherId,UserId) a
 JOIN dbo.Vouchers v ON v.Id=a.VoucherId WHERE v.PerUserLimit IS NOT NULL AND a.Uses>v.PerUserLimit;
INSERT @checks SELECT N'Invalid voucher terms', COUNT_BIG(*) FROM dbo.Vouchers
 WHERE DiscountType NOT IN (1,2) OR DiscountValue<=0 OR (DiscountType=1 AND DiscountValue>100)
 OR (MaxDiscountAmount IS NOT NULL AND (DiscountType<>1 OR MaxDiscountAmount<=0))
 OR MinOrderAmount<0 OR UsedCount<0 OR UsageLimit<=0 OR PerUserLimit<=0 OR UsedCount>UsageLimit OR StartAt>=EndAt;

-- All review states, not just publicly visible reviews.
INSERT @checks SELECT N'Review owner or product mismatch', COUNT_BIG(*) FROM dbo.Reviews r
 LEFT JOIN dbo.OrderItems i ON i.Id=r.OrderItemId LEFT JOIN dbo.Orders o ON o.Id=i.OrderId
 WHERE i.Id IS NULL OR o.Id IS NULL OR o.UserId<>r.UserId OR i.ProductId<>r.ProductId;
INSERT @checks SELECT N'Duplicate review for order item', COUNT_BIG(*) FROM (
 SELECT OrderItemId FROM dbo.Reviews GROUP BY OrderItemId HAVING COUNT_BIG(*)>1) d;
INSERT @checks SELECT N'Invalid review rating or status', COUNT_BIG(*) FROM dbo.Reviews WHERE Rating NOT BETWEEN 1 AND 5 OR Status NOT IN (0,1,2);

INSERT @checks SELECT N'Notification order ownership mismatch', COUNT_BIG(*) FROM dbo.Notifications n
 LEFT JOIN dbo.Users u ON u.Id=n.UserId LEFT JOIN dbo.Orders o ON o.Id=n.OrderId
 WHERE u.Id IS NULL OR (n.OrderId IS NOT NULL AND (o.Id IS NULL OR o.UserId<>n.UserId));
INSERT @checks SELECT N'Invalid notification event mapping', COUNT_BIG(*) FROM dbo.Notifications
 WHERE Type NOT IN (1,2,3,4) OR (OrderId IS NULL AND EventKind IS NOT NULL) OR (OrderId IS NOT NULL AND EventKind IS NULL)
 OR (EventKind IS NOT NULL AND NOT ((Type=1 AND EventKind BETWEEN 1 AND 6) OR (Type=2 AND EventKind=7)));
INSERT @checks SELECT N'Duplicate linked notification event', COUNT_BIG(*) FROM (
 SELECT OrderId,EventKind FROM dbo.Notifications WHERE OrderId IS NOT NULL AND EventKind IS NOT NULL GROUP BY OrderId,EventKind HAVING COUNT_BIG(*)>1) d;
INSERT @checks SELECT N'Invalid notification timestamps', COUNT_BIG(*) FROM dbo.Notifications WHERE ReadAt<CreatedAt OR UpdatedAt<CreatedAt;
INSERT @review SELECT N'Orders without placed event (coverage not established)', COUNT_BIG(*) FROM dbo.Orders o
 WHERE NOT EXISTS(SELECT 1 FROM dbo.Notifications n WHERE n.OrderId=o.Id AND n.EventKind=1);
INSERT @review SELECT N'Orders without fingerprint or voucher (legacy scope)', COUNT_BIG(*) FROM dbo.Orders
 WHERE CheckoutRequestFingerprint IS NULL AND VoucherId IS NULL;

-- Evidence: no PII, IDs, hashes or connection strings emitted. Empty tables are not positive evidence.
SELECT N'Users' AS TableName,COUNT_BIG(*) AS [RowCount] FROM dbo.Users UNION ALL
SELECT N'UserAddresses',COUNT_BIG(*) FROM dbo.UserAddresses UNION ALL
SELECT N'Categories',COUNT_BIG(*) FROM dbo.Categories UNION ALL
SELECT N'Products',COUNT_BIG(*) FROM dbo.Products UNION ALL
SELECT N'ProductImages',COUNT_BIG(*) FROM dbo.ProductImages UNION ALL
SELECT N'Carts',COUNT_BIG(*) FROM dbo.Carts UNION ALL
SELECT N'CartItems',COUNT_BIG(*) FROM dbo.CartItems UNION ALL
SELECT N'Orders',COUNT_BIG(*) FROM dbo.Orders UNION ALL
SELECT N'OrderItems',COUNT_BIG(*) FROM dbo.OrderItems UNION ALL
SELECT N'Payments',COUNT_BIG(*) FROM dbo.Payments UNION ALL
SELECT N'Vouchers',COUNT_BIG(*) FROM dbo.Vouchers UNION ALL
SELECT N'Reviews',COUNT_BIG(*) FROM dbo.Reviews UNION ALL
SELECT N'Notifications',COUNT_BIG(*) FROM dbo.Notifications ORDER BY TableName;
SELECT COUNT_BIG(*) AS AuditedCheckoutOrVoucherOrders FROM dbo.Orders WHERE CheckoutRequestFingerprint IS NOT NULL OR VoucherId IS NOT NULL;
SELECT CheckName,Violations,CASE WHEN Violations=0 THEN N'PASS' ELSE N'FAIL' END AS Result FROM @checks ORDER BY CheckName;
SELECT CheckName,Observations FROM @review ORDER BY CheckName;
IF EXISTS(SELECT 1 FROM @checks WHERE Violations<>0) THROW 51325, 'Backend data audit failed. Investigate; do not auto-repair.', 1;
SELECT N'PASS' AS BackendDataIntegrityResult,DB_NAME() AS DatabaseName;
