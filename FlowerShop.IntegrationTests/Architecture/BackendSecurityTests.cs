using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Reflection;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using FlowerShop.Application.DTOs.Auth;
using FlowerShop.Domain.Entities;
using FlowerShop.Domain.Enums;
using FlowerShop.Infrastructure.Data;
using FlowerShop.IntegrationTests.Helpers;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Tokens;
using Xunit;

namespace FlowerShop.IntegrationTests.Architecture;

public sealed class BackendSecurityTests
{
    private const string Customer = nameof(UserRole.Customer);
    private const string Admin = nameof(UserRole.Admin);
    private const string Public = "Public";
    private const string Password = "TestPassword#2026";
    private const string Unread = "/api/notifications/unread-count";

    // Exact reviewed controller/action inventory, not a claim about framework endpoints
    // such as OData metadata or OpenAPI. Re-review this baseline for new actions.
    [Fact]
    public void ControllerActions_ShouldMatchReviewedAuthorization()
    {
        var reviewed = new Dictionary<string, (string Role, int Count)>(StringComparer.Ordinal)
        {
            ["AuthController"] = (Public, 5), ["CartController"] = (Customer, 4),
            ["CheckoutController"] = (Customer, 2), ["VouchersController"] = (Customer, 2),
            ["OrdersController"] = (Customer, 2), ["UserProfileController"] = (Customer, 3),
            ["ProductStockController"] = (Admin, 2), ["AdminReviewsController"] = (Admin, 2),
            ["ProductReviewsController"] = (Public, 2), ["ProductCommandsController"] = (Admin, 3),
            ["CategoryCommandsController"] = (Admin, 3), ["AdminOrdersQueryController"] = (Admin, 2),
            ["CustomerOrderCancellationController"] = (Customer, 1), ["ProductImagesController"] = (Admin, 6),
            ["ReviewsController"] = (Customer, 5), ["AdminVouchersController"] = (Admin, 5),
            ["AdminOrderManagementController"] = (Admin, 4), ["UserAddressesController"] = (Customer, 6),
            ["NotificationsController"] = (Customer, 4), ["ProductsController"] = (Public, 2),
            ["OnlinePaymentsController"] = (Customer, 2), ["PayOSWebhookController"] = (Public, 1),
            ["ChatController"] = (Customer, 5), ["AdminChatController"] = (Admin, 6),
            ["CategoriesController"] = (Public, 2), ["AdminProductsController"] = (Admin, 2)
        };
        var controllers = typeof(global::FlowerShop.API.Program).Assembly.GetTypes()
            .Where(t => t.IsClass && !t.IsAbstract && typeof(ControllerBase).IsAssignableFrom(t)).ToArray();
        Assert.Equal(reviewed.Keys.OrderBy(x => x, StringComparer.Ordinal),
            controllers.Select(t => t.Name).OrderBy(x => x, StringComparer.Ordinal));
        var total = 0;
        foreach (var controller in controllers)
        {
            var actions = controller.GetMethods(BindingFlags.Public | BindingFlags.Instance | BindingFlags.DeclaredOnly)
                .Where(m => !m.IsSpecialName && !m.IsDefined(typeof(NonActionAttribute), true)).ToArray();
            var baseline = reviewed[controller.Name];
            Assert.Equal(baseline.Count, actions.Length);
            total += actions.Length;
            foreach (var action in actions)
            {
                var expected = controller.Name == "ProductImagesController" && action.Name == "GetPublic"
                    ? Public : baseline.Role;
                var anonymous = controller.IsDefined(typeof(AllowAnonymousAttribute), true) ||
                    action.IsDefined(typeof(AllowAnonymousAttribute), true);
                var authorization = controller.GetCustomAttributes<AuthorizeAttribute>(true)
                    .Concat(action.GetCustomAttributes<AuthorizeAttribute>(true)).ToArray();
                var location = controller.Name + "." + action.Name;
                if (expected == Public)
                {
                    Assert.True(anonymous || authorization.Length == 0, $"Public action is no longer public: {location}");
                }
                else
                {
                    Assert.False(anonymous, $"Protected action allows anonymous: {location}");
                    Assert.NotEmpty(authorization);
                    Assert.True(authorization.All(a => a.Roles == expected && string.IsNullOrEmpty(a.Policy)
                        && string.IsNullOrEmpty(a.AuthenticationSchemes)), $"Unexpected authorization metadata: {location}");
                }
            }
        }
        Assert.Equal(83, total);
    }

    [Fact]
    public Task ProtectedRoutes_ShouldRejectAnonymousAndWrongRole() => WithFixtureAsync(async f =>
    {
        var id = Guid.NewGuid().ToString("D");
        var routes = new List<(string Role, HttpMethod Method, string Path)>();
        void Add(string role, HttpMethod method, params string[] paths)
            => routes.AddRange(paths.Select(path => (role, method, path)));

        Add(Customer, HttpMethod.Get, "/api/cart", "/api/vouchers/available", "/api/orders", $"/api/orders/{id}",
            "/api/me/profile", "/api/reviews/me", "/api/reviews/eligible-items", "/api/me/addresses", $"/api/me/addresses/{id}",
            "/api/notifications", Unread, "/api/chat/messages", "/api/chat/unread", "/api/chat/events");
        Add(Customer, HttpMethod.Post, "/api/cart/items", "/api/orders/checkout", "/api/orders/checkout/quote", "/api/vouchers/preview",
            $"/api/orders/{id}/payment/link", $"/api/orders/{id}/payment/refresh",
            $"/api/orders/{id}/cancel", "/api/reviews", "/api/me/addresses", "/api/me/profile/email-verification", "/api/chat/messages");
        Add(Customer, HttpMethod.Put, $"/api/cart/items/{id}", "/api/me/profile", $"/api/reviews/{id}", $"/api/me/addresses/{id}");
        Add(Customer, HttpMethod.Delete, $"/api/cart/items/{id}", $"/api/reviews/{id}", $"/api/me/addresses/{id}");
        Add(Customer, HttpMethod.Patch, $"/api/me/addresses/{id}/default", $"/api/notifications/{id}/read", "/api/notifications/read-all", "/api/chat/read");

        Add(Admin, HttpMethod.Get, "/api/admin/reviews", "/api/admin/orders", $"/api/admin/orders/{id}",
            $"/api/admin/products/{id}/images", "/api/admin/vouchers", $"/api/admin/vouchers/{id}",
            "/odata/v1/AdminProducts", $"/odata/v1/AdminProducts({id})", "/api/admin/chat/conversations",
            $"/api/admin/chat/conversations/{id}/messages", "/api/admin/chat/unread", "/api/admin/chat/events");
        Add(Admin, HttpMethod.Post, $"/api/products/{id}/stock/increase", $"/api/products/{id}/stock/decrease",
            "/api/products", "/api/categories", $"/api/products/{id}/images", "/api/admin/vouchers",
            $"/api/admin/orders/{id}/cancel", $"/api/admin/orders/{id}/payments/cod/confirm",
            $"/api/admin/orders/{id}/payment/refund", $"/api/admin/chat/conversations/{id}/messages");
        Add(Admin, HttpMethod.Put, $"/api/products/{id}", $"/api/categories/{id}", $"/api/products/{id}/images/{id}/primary",
            $"/api/products/{id}/images/order", $"/api/admin/vouchers/{id}");
        Add(Admin, HttpMethod.Delete, $"/api/products/{id}", $"/api/categories/{id}", $"/api/products/{id}/images/{id}");
        Add(Admin, HttpMethod.Patch, $"/api/admin/reviews/{id}/status", $"/api/admin/vouchers/{id}/status", $"/api/admin/orders/{id}/status",
            $"/api/admin/chat/conversations/{id}/read");
        Assert.Equal(70, routes.Count);
        var aliceToken = Token(f, ClaimsFor(f.Alice));
        var adminToken = Token(f, ClaimsFor(f.Administrator));
        foreach (var (role, method, path) in routes)
        {
            await ExpectAsync(f.Client, method, path, null, HttpStatusCode.Unauthorized);
            await ExpectAsync(f.Client, method, path, role == Customer ? adminToken : aliceToken, HttpStatusCode.Forbidden);
        }
        // Neither refused requests nor reads should create a fixture-owned cart.
        Assert.False(await f.Db.Carts.AnyAsync(x => x.UserId == f.Alice.Id || x.UserId == f.Administrator.Id));
    });

    [Fact]
    public Task Jwt_ShouldRejectInvalidSignatureAlgorithmClaimsIssuerAudienceAndLifetime() => WithFixtureAsync(async f =>
    {
        var claims = ClaimsFor(f.Alice);
        var now = DateTime.UtcNow;
        var valid = Token(f, claims);
        await ExpectAsync(f.Client, HttpMethod.Get, Unread, valid, HttpStatusCode.OK);
        var invalid = new (string Name, string Value)[]
        {
            ("malformed", "not-a-jwt"),
            ("wrong signing key", Token(f, claims, key: RandomNumberGenerator.GetBytes(64))),
            ("wrong algorithm", Token(f, claims, algorithm: SecurityAlgorithms.HmacSha384)),
            ("unsigned", Token(f, claims, algorithm: null)),
            ("wrong issuer", Token(f, claims, issuer: "invalid-issuer")),
            ("wrong audience", Token(f, claims, audience: "invalid-audience")),
            ("expired", Token(f, claims, expires: now.AddMinutes(-2))),
            ("not yet valid", Token(f, claims, notBefore: now.AddMinutes(2))),
            ("no subject", Token(f, [new Claim("role", Customer)])),
            ("no role", Token(f, [new Claim("sub", f.Alice.Id.ToString())])),
            ("bad subject", Token(f, [new Claim("sub", "not-a-guid"), new Claim("role", Customer)])),
            ("empty subject", Token(f, [new Claim("sub", Guid.Empty.ToString()), new Claim("role", Customer)])),
            ("unknown subject", Token(f, [new Claim("sub", Guid.NewGuid().ToString()), new Claim("role", Customer)])),
            ("wrong role", Token(f, [new Claim("sub", f.Alice.Id.ToString()), new Claim("role", Admin)])),
            ("unknown role", Token(f, [new Claim("sub", f.Alice.Id.ToString()), new Claim("role", "Other")])),
            ("duplicate role", Token(f, [..claims, new Claim("role", Admin)])),
            ("duplicate subject", Token(f, [..claims, new Claim("sub", f.Administrator.Id.ToString())]))
        };
        foreach (var (name, token) in invalid)
        {
            using var response = await SendAsync(f.Client, HttpMethod.Get, Unread, token);
            Assert.True(response.StatusCode == HttpStatusCode.Unauthorized, $"JWT case '{name}' was not rejected: {response.StatusCode}");
        }
        // A duplicate-role token must never reach an admin endpoint either.
        var ambiguous = Token(f, [..claims, new Claim("role", Admin)]);
        await ExpectAsync(f.Client, HttpMethod.Get, "/odata/v1/AdminProducts", ambiguous, HttpStatusCode.Unauthorized);
    });

    [Fact]
    public Task Jwt_ShouldRejectExistingTokenAfterRoleChangeOrDeactivation() => WithFixtureAsync(async f =>
    {
        var token = Token(f, ClaimsFor(f.Alice));
        await ExpectAsync(f.Client, HttpMethod.Get, Unread, token, HttpStatusCode.OK);
        Assert.Equal(1, await f.Db.Users.Where(x => x.Id == f.Alice.Id)
            .ExecuteUpdateAsync(s => s.SetProperty(x => x.Role, UserRole.Admin)));
        await ExpectAsync(f.Client, HttpMethod.Get, Unread, token, HttpStatusCode.Unauthorized);
        var newRole = Token(f, [new Claim("sub", f.Alice.Id.ToString()), new Claim("role", Admin)]);
        await ExpectAsync(f.Client, HttpMethod.Get, "/api/cart", newRole, HttpStatusCode.Forbidden);
        Assert.Equal(1, await f.Db.Users.Where(x => x.Id == f.Alice.Id)
            .ExecuteUpdateAsync(s => s.SetProperty(x => x.Role, UserRole.Customer).SetProperty(x => x.IsActive, false)));
        await ExpectAsync(f.Client, HttpMethod.Get, Unread, token, HttpStatusCode.Unauthorized);
        await ExpectAsync(f.Client, HttpMethod.Get, "/api/cart", token, HttpStatusCode.Unauthorized);
    });

    [Fact]
    public Task ValidLoginAndPublicCatalog_ShouldRemainAvailableAndPrivateResponsesNoStore() => WithFixtureAsync(async f =>
    {
        using var login = await f.Client.PostAsJsonAsync("/api/auth/login", new LoginDto { Email = f.Alice.Email, Password = Password });
        Assert.Equal(HttpStatusCode.OK, login.StatusCode);
        Assert.True(login.Headers.CacheControl?.NoStore == true);
        var dto = Assert.IsType<LoginResponseDto>(await login.Content.ReadFromJsonAsync<LoginResponseDto>());
        Assert.False(string.IsNullOrWhiteSpace(dto.AccessToken));
        using var cart = await SendAsync(f.Client, HttpMethod.Get, "/api/cart", dto.AccessToken);
        Assert.Equal(HttpStatusCode.OK, cart.StatusCode);
        Assert.True(cart.Headers.CacheControl?.NoStore == true);
        await ExpectAsync(f.Client, HttpMethod.Get, Unread, dto.AccessToken, HttpStatusCode.OK);
        await ExpectAsync(f.Client, HttpMethod.Get, "/odata/v1/Products?$top=1", null, HttpStatusCode.OK);
        await ExpectAsync(f.Client, HttpMethod.Get, "/odata/v1/Categories?$top=1", null, HttpStatusCode.OK);
        await ExpectAsync(f.Client, HttpMethod.Get, "/odata/v1/AdminProducts?$top=1", Token(f, ClaimsFor(f.Administrator)), HttpStatusCode.OK);
    });

    private static Claim[] ClaimsFor(User user) => [new("sub", user.Id.ToString()), new("role", user.Role.ToString())];

    // Signing material belongs to this ephemeral test host only. Never print it.
    private static string Token(Fixture f, IEnumerable<Claim> claims, string? issuer = null, string? audience = null,
        string? algorithm = SecurityAlgorithms.HmacSha256, byte[]? key = null, DateTime? expires = null, DateTime? notBefore = null)
    {
        var now = DateTime.UtcNow;
        var config = f.Configuration;
        var descriptor = new SecurityTokenDescriptor
        {
            Issuer = issuer ?? config["Jwt:Issuer"], Audience = audience ?? config["Jwt:Audience"],
            IssuedAt = now.AddMinutes(-10), NotBefore = notBefore ?? now.AddMinutes(-10), Expires = expires ?? now.AddMinutes(5),
            Subject = new ClaimsIdentity(claims),
            SigningCredentials = algorithm is null ? null : new SigningCredentials(
                new SymmetricSecurityKey(key ?? Encoding.UTF8.GetBytes(config["Jwt:Key"] ?? throw new InvalidOperationException("Missing test signing key."))), algorithm)
        };
        return new JsonWebTokenHandler().CreateToken(descriptor);
    }

    private static async Task<HttpResponseMessage> SendAsync(HttpClient client, HttpMethod method, string path, string? token)
    {
        using var request = new HttpRequestMessage(method, path);
        if (token is not null) request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
        // Supply matching content types so routing selects the real upload action,
        // but authentication must reject the request before business logic.
        if (method == HttpMethod.Post && path.EndsWith("/images", StringComparison.Ordinal))
            request.Content = new MultipartFormDataContent();
        else if (method == HttpMethod.Post || method == HttpMethod.Put || method == HttpMethod.Patch)
            request.Content = JsonContent.Create(new Dictionary<string, string>());
        return await client.SendAsync(request);
    }

    private static async Task ExpectAsync(HttpClient client, HttpMethod method, string path, string? token, HttpStatusCode expected)
    {
        using var response = await SendAsync(client, method, path, token);
        Assert.True(response.StatusCode == expected, $"{method} {path}: expected {expected}, got {response.StatusCode}.");
    }

    private static async Task WithFixtureAsync(Func<Fixture, Task> action)
    {
        var connection = Environment.GetEnvironmentVariable("FLOWERSHOP_TEST_CONNECTION_STRING")
            ?? throw new InvalidOperationException("Missing FLOWERSHOP_TEST_CONNECTION_STRING.");
        using var factory = new TestApiFactory(connection);
        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<FlowerShopDbContext>();
        var hasher = scope.ServiceProvider.GetRequiredService<IPasswordHasher<User>>();
        User NewUser(UserRole role)
        {
            var user = new User { FullName = "Backend security test", Email = $"bst-{Guid.NewGuid():N}@example.invalid", Role = role, IsActive = true };
            user.PasswordHash = hasher.HashPassword(user, Password);
            return user;
        }
        var alice = NewUser(UserRole.Customer);
        var admin = NewUser(UserRole.Admin);
        Guid[] ids = [alice.Id, admin.Id];
        try
        {
            db.AddRange(alice, admin);
            await db.SaveChangesAsync();
            db.ChangeTracker.Clear();
            using var client = factory.CreateClient(new WebApplicationFactoryClientOptions
            { BaseAddress = new Uri("https://localhost"), AllowAutoRedirect = false });
            await action(new Fixture(db, client, scope.ServiceProvider.GetRequiredService<IConfiguration>(), alice, admin));
        }
        finally
        {
            db.ChangeTracker.Clear();
            // Clean up fixture-owned carts even if a regression permits an unexpected write.
            var cartIds = await db.Carts.Where(x => ids.Contains(x.UserId)).Select(x => x.Id).ToArrayAsync();
            await db.CartItems.Where(x => cartIds.Contains(x.CartId)).ExecuteDeleteAsync();
            await db.Carts.Where(x => cartIds.Contains(x.Id)).ExecuteDeleteAsync();
            await db.Users.Where(x => ids.Contains(x.Id)).ExecuteDeleteAsync();
        }
    }

    private sealed record Fixture(FlowerShopDbContext Db, HttpClient Client, IConfiguration Configuration, User Alice, User Administrator);
}
