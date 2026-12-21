using System.Reflection;
using System.Text.Json;
using System.Text.RegularExpressions;
using FlowerShop.API.OData;
using FlowerShop.Application.DTOs.Orders;
using FlowerShop.Application.DTOs.Notifications;
using FlowerShop.Domain.Enums;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Routing;
using Microsoft.AspNetCore.OData.Query;
using Microsoft.OData.Edm;
using Xunit;

namespace FlowerShop.IntegrationTests.Architecture;

public sealed class BackendApiContractTests
{
    [Fact]
    public void RestInventory_ShouldMatchControllerRoutesRolesAndBindings()
    {
        var expected = ReadManifest().Where(x => x.Protocol == "REST").ToArray();
        Assert.Equal(77, expected.Length);
        var actual = new List<RouteContract>();
        foreach (var controller in Controllers())
        {
            var prefix = controller.GetCustomAttribute<RouteAttribute>()?.Template;
            if (prefix is null) continue;
            foreach (var action in Actions(controller))
            foreach (var attribute in action.GetCustomAttributes<HttpMethodAttribute>())
            foreach (var method in attribute.HttpMethods)
            {
                var tail = attribute.Template ?? string.Empty;
                var template = tail.StartsWith('/') ? tail : $"/{prefix.Trim('/')}/{tail.Trim('/')}";
                var path = Regex.Replace(template.TrimEnd('/'), @"\{([^}:]+):guid\}", "{$1}");
                var parameters = action.GetParameters();
                var body = parameters.SingleOrDefault(p => p.IsDefined(typeof(FromBodyAttribute)));
                var form = parameters.SingleOrDefault(p => p.IsDefined(typeof(FromFormAttribute)));
                var request = body?.ParameterType.Name ?? (form is null ? null : "multipart:" + form.Name);
                var query = parameters.Where(p => p.IsDefined(typeof(FromQueryAttribute)))
                    .SelectMany(p => p.ParameterType == typeof(NotificationQueryDto)
                        ? p.ParameterType.GetProperties().Select(prop => JsonNamingPolicy.CamelCase.ConvertName(prop.Name))
                        : new[] { p.Name! }).OrderBy(x => x, StringComparer.Ordinal).ToArray();
                var responses = action.GetCustomAttributes<ProducesResponseTypeAttribute>()
                    .Where(a => a.StatusCode is >= 200 and < 300).ToArray();
                var row = Assert.Single(expected, r => r.Method == method && r.Path == path);
                Assert.Equal(controller.Name, row.Controller);
                Assert.Equal(Role(controller, action), row.Role);
                Assert.Equal(request, row.Request);
                Assert.Equal(query, row.Query.OrderBy(x => x, StringComparer.Ordinal).ToArray());
                // Some legacy IActionResult actions lack explicit response metadata.
                // Their documented success/body comes from source review and HTTP regression tests.
                if (responses.Length > 0)
                {
                    Assert.Equal(row.Success.OrderBy(x => x), responses.Select(x => x.StatusCode).Distinct().OrderBy(x => x));
                    foreach (var response in responses.Where(x => x.StatusCode != 204))
                        Assert.Equal(row.Response, TypeName(response.Type));
                }
                actual.Add(row);
            }
        }
        Assert.Equal(expected.Select(Key).OrderBy(x => x, StringComparer.Ordinal), actual.Select(Key).OrderBy(x => x, StringComparer.Ordinal));
    }

    [Fact]
    public void ODataInventory_ShouldMatchEdmSetsAndReadOnlyQueryPolicy()
    {
        var expected = ReadManifest().Where(x => x.Protocol == "OData").ToArray();
        Assert.Equal(6, expected.Length);
        var container = EdmModelFactory.Create().EntityContainer ?? throw new InvalidOperationException("Missing OData entity container.");
        var sets = container.Elements.OfType<IEdmEntitySet>()
            .Select(x => x.Name).OrderBy(x => x, StringComparer.Ordinal).ToArray();
        Assert.Equal(new[] { "AdminProducts", "Categories", "Products" }, sets);
        foreach (var set in sets)
        {
            var controller = Assert.Single(Controllers(), c => c.Name == set + "Controller");
            var actions = Actions(controller);
            Assert.Equal(2, actions.Length);
            Assert.All(actions, a => Assert.Equal("Get", a.Name));
            var list = Assert.Single(actions, a => a.GetParameters().Length == 0);
            var detail = Assert.Single(actions, a => a.GetParameters().Any(p => p.Name == "key" && p.ParameterType == typeof(Guid)));
            var listRow = Assert.Single(expected, r => r.Path == "/odata/v1/" + set && r.Method == "GET");
            var detailRow = Assert.Single(expected, r => r.Path == "/odata/v1/" + set + "({key})" && r.Method == "GET");
            Assert.Equal(listRow.Controller, controller.Name);
            Assert.Equal(detailRow.Controller, controller.Name);
            Assert.Equal(listRow.Role, Role(controller, list));
            Assert.Equal(detailRow.Role, Role(controller, detail));
            var policy = list.GetCustomAttribute<ReadOnlyODataQueryAttribute>();
            Assert.NotNull(policy);
            Assert.Equal(20, policy.PageSize);
            Assert.Equal(100, policy.MaxTop);
            Assert.Equal(10000, policy.MaxSkip);
            Assert.Equal(30, policy.MaxNodeCount);
            Assert.Equal(2, policy.MaxOrderByNodeCount);
            Assert.True(policy.EnsureStableOrdering);
            Assert.Equal(AllowedQueryOptions.Filter | AllowedQueryOptions.OrderBy | AllowedQueryOptions.Select |
                AllowedQueryOptions.Top | AllowedQueryOptions.Skip | AllowedQueryOptions.Count, policy.AllowedQueryOptions);
            Assert.Equal("ODataCollection<" + TypeName(list.ReturnType.GetGenericArguments()[0]) + ">", listRow.Response);
            Assert.Equal(TypeName(detail.ReturnType.GetGenericArguments()[0].GetGenericArguments()[0]), detailRow.Response);
        }
    }

    [Fact]
    public void CriticalJsonContract_ShouldPreserveCheckoutNotificationFieldsAndEnumValues()
    {
        // Web serialization defaults used by current controllers. This is a DTO check,
        // not a substitute for existing HTTP serialization/regression tests.
        var options = new JsonSerializerOptions(JsonSerializerDefaults.Web);
        var checkout = JsonSerializer.SerializeToElement(new CheckoutRequestDto(), options);
        AssertFields(checkout, "checkoutRequestId", "shippingAddressId", "paymentMethod", "note", "voucherCode", "expectedTotalAmount");
        var notification = JsonSerializer.SerializeToElement(new NotificationDto(Guid.NewGuid(), NotificationType.Order,
            "Title", "Content", null, null, null, false, null, DateTime.UnixEpoch), options);
        AssertFields(notification, "notificationId", "type", "title", "content", "targetUrl", "orderId", "eventKind", "isRead", "readAtUtc", "createdAtUtc");
        Assert.Equal(1, notification.GetProperty("type").GetInt32());
        Assert.Equal(1, (int)PaymentMethod.CashOnDelivery);
        Assert.Equal(new[] { 0, 1, 2, 3, 4, 5 }, new[] { (int)OrderStatus.Pending, (int)OrderStatus.Confirmed,
            (int)OrderStatus.Preparing, (int)OrderStatus.Shipping, (int)OrderStatus.Delivered, (int)OrderStatus.Cancelled });
        Assert.Equal(new[] { 0, 1, 2, 3, 4, 5, 6 }, new[] { (int)PaymentStatus.Pending, (int)PaymentStatus.Processing,
            (int)PaymentStatus.Paid, (int)PaymentStatus.Failed, (int)PaymentStatus.Cancelled, (int)PaymentStatus.Refunded,
            (int)PaymentStatus.RefundPending });
        Assert.Equal(new[] { 0, 1, 2 }, new[] { (int)ReviewStatus.Published, (int)ReviewStatus.Hidden, (int)ReviewStatus.Deleted });
        Assert.Equal(new[] { 1, 2 }, new[] { (int)DiscountType.Percentage, (int)DiscountType.FixedAmount });
        Assert.Equal(new[] { 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11 }, new[] { (int)NotificationEventKind.OrderPlaced, (int)NotificationEventKind.OrderConfirmed,
            (int)NotificationEventKind.OrderPreparing, (int)NotificationEventKind.OrderShipping, (int)NotificationEventKind.OrderDelivered,
            (int)NotificationEventKind.OrderCancelled, (int)NotificationEventKind.CodPaymentCollected,
            (int)NotificationEventKind.PaymentReceived, (int)NotificationEventKind.PaymentFailed,
            (int)NotificationEventKind.RefundPending, (int)NotificationEventKind.PaymentRefunded });
    }

    private static void AssertFields(JsonElement json, params string[] fields) => Assert.Equal(fields.OrderBy(x => x, StringComparer.Ordinal),
        json.EnumerateObject().Select(x => x.Name).OrderBy(x => x, StringComparer.Ordinal));
    private static Type[] Controllers() => typeof(global::FlowerShop.API.Program).Assembly.GetTypes()
        .Where(t => t.IsClass && !t.IsAbstract && typeof(ControllerBase).IsAssignableFrom(t)).ToArray();
    private static MethodInfo[] Actions(Type t) => t.GetMethods(BindingFlags.Public | BindingFlags.Instance | BindingFlags.DeclaredOnly)
        .Where(m => !m.IsSpecialName && !m.IsDefined(typeof(NonActionAttribute), true)).ToArray();
    private static string Role(Type controller, MethodInfo action)
    {
        if (controller.IsDefined(typeof(AllowAnonymousAttribute), true) || action.IsDefined(typeof(AllowAnonymousAttribute), true)) return "Public";
        var roles = controller.GetCustomAttributes<AuthorizeAttribute>(true).Concat(action.GetCustomAttributes<AuthorizeAttribute>(true)).ToArray();
        if (roles.Length == 0) return "Public";
        Assert.All(roles, r => Assert.True(r.Roles is "Admin" or "Customer"));
        return Assert.Single(roles.Select(r => r.Roles!).Distinct());
    }
    private static string TypeName(Type type) => !type.IsGenericType ? type.Name :
        type.Name.Split('`')[0] + "<" + string.Join(",", type.GetGenericArguments().Select(TypeName)) + ">";
    private static string Key(RouteContract r) => r.Method + " " + r.Path;
    private static RouteContract[] ReadManifest()
    {
        for (DirectoryInfo? dir = new(AppContext.BaseDirectory); dir is not null; dir = dir.Parent)
        {
            if (!File.Exists(Path.Combine(dir.FullName, "FlowerShop.slnx"))) continue;
            var manifest = JsonSerializer.Deserialize<RouteContract[]>(File.ReadAllText(Path.Combine(dir.FullName, "docs", "backend-api-contract.json")), new JsonSerializerOptions(JsonSerializerDefaults.Web));
            Assert.NotNull(manifest);
            Assert.Equal(83, manifest.Length);
            Assert.Equal(83, manifest.Select(Key).Distinct(StringComparer.Ordinal).Count());
            return manifest;
        }
        throw new InvalidOperationException("Run API contract tests inside the FlowerShop repository.");
    }
    private sealed record RouteContract(string Controller, string Role, string Method, string Path, string? Request,
        string? Response, int[] Success, string[] Query, string Protocol);
}
