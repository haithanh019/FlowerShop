using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.RegularExpressions;
using FlowerShop.Application.Common.Exceptions;
using FlowerShop.Application.Common.Messaging;
using FlowerShop.Application.DTOs.Auth;
using FlowerShop.Application.Interfaces.Services;
using FlowerShop.Domain.Entities;
using FlowerShop.Domain.Enums;
using FlowerShop.Domain.Interfaces;
using FlowerShop.Infrastructure.Data;
using FlowerShop.IntegrationTests.Helpers;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Xunit;

namespace FlowerShop.IntegrationTests.Application;

public sealed class AccountRecoveryTests
{
    private const string OldPassword = "FlowerShop#2026", NewPassword = "AnotherOne#2027";

    [Fact]
    public async Task Reset_ShouldWorkOnceAndEndOldSessions()
    {
        await WithCustomerAsync(async s =>
        {
            var oldToken = (await LoginAsync(s, OldPassword)).AccessToken;
            Assert.Equal(HttpStatusCode.OK, await ProfileAsync(s, oldToken));

            await PostAsync(s, "forgot-password", new { email = $" {s.Email.ToUpperInvariant()} " }, HttpStatusCode.NoContent);
            var code = await CodeAsync(s, "reset-password");
            Assert.DoesNotContain(code, string.Join('|', await s.Db.AccountTokens.Select(x => Convert.ToHexString(x.TokenHash)).ToArrayAsync()));

            var body = new { code, password = NewPassword, confirmPassword = NewPassword };
            // Of two requests with the same code, one wins.
            var answers = await Task.WhenAll(s.Client.PostAsJsonAsync("/api/auth/reset-password", body),
                s.Client.PostAsJsonAsync("/api/auth/reset-password", body));
            Assert.Equal([HttpStatusCode.NoContent, HttpStatusCode.Conflict], answers.Select(x => x.StatusCode).Order());

            Assert.Equal(HttpStatusCode.Unauthorized, await ProfileAsync(s, oldToken));
            await Assert.ThrowsAsync<BusinessException>(() => LoginAsync(s, OldPassword));
            Assert.Equal(HttpStatusCode.OK, await ProfileAsync(s, (await LoginAsync(s, NewPassword)).AccessToken));
            Assert.True((await s.Db.Users.AsNoTracking().SingleAsync(x => x.Id == s.UserId)).IsEmailVerified);
        });
    }

    [Fact]
    public async Task OldExpiredAndForeignCodes_ShouldBeRefused()
    {
        await WithCustomerAsync(async s =>
        {
            // The verification code of the registration mail cannot change a password.
            var verification = await CodeAsync(s, "verify-email");
            await RefuseAsync(verification);

            await UseAsync(s, x => x.RequestPasswordResetAsync(new() { Email = s.Email }));
            var first = await CodeAsync(s, "reset-password");
            await s.Db.OutboxMessages.Where(x => x.SubjectId == s.UserId)
                .ExecuteUpdateAsync(p => p.SetProperty(x => x.CreatedAt, DateTime.UtcNow.AddMinutes(-2)));
            await UseAsync(s, x => x.RequestPasswordResetAsync(new() { Email = s.Email }));
            var second = await CodeAsync(s, "reset-password");
            await RefuseAsync(first);

            await s.Db.AccountTokens.Where(x => x.UserId == s.UserId)
                .ExecuteUpdateAsync(p => p.SetProperty(x => x.ExpiresAt, DateTime.UtcNow.AddSeconds(-1)));
            await RefuseAsync(second);
            await LoginAsync(s, OldPassword);

            async Task RefuseAsync(string code) => Assert.Equal("ACCOUNT_CODE_INVALID",
                (await Assert.ThrowsAsync<BusinessException>(() => UseAsync(s, x => x.ResetPasswordAsync(
                    new() { Code = code, Password = NewPassword, ConfirmPassword = NewPassword })))).Message);
        });
    }

    [Fact]
    public async Task ForgotPassword_ShouldNotTellAccountsApartOrFloodAMailbox()
    {
        await WithCustomerAsync(async s =>
        {
            var known = await s.Client.PostAsJsonAsync("/api/auth/forgot-password", new { email = s.Email });
            var unknown = await s.Client.PostAsJsonAsync("/api/auth/forgot-password", new { email = "nobody-" + s.Email });
            Assert.Equal((HttpStatusCode.NoContent, ""), (known.StatusCode, await known.Content.ReadAsStringAsync()));
            Assert.Equal((HttpStatusCode.NoContent, ""), (unknown.StatusCode, await unknown.Content.ReadAsStringAsync()));

            await Task.WhenAll(Enumerable.Range(0, 3).Select(_ => UseAsync(s, x => x.RequestPasswordResetAsync(new() { Email = s.Email }))));
            Assert.Equal(1, await s.Db.OutboxMessages.CountAsync(x => x.SubjectId == s.UserId && x.Kind == OutboxMessageKind.PasswordReset));

            // Five an hour, even when the last one is minutes ago.
            var time = DateTime.UtcNow.AddMinutes(-30);
            s.Db.AddRange(Enumerable.Range(0, 4).Select(_ => new OutboxMessage
                { Kind = OutboxMessageKind.PasswordReset, SubjectId = s.UserId, CreatedAt = time, NextAttemptAt = time }));
            await s.Db.SaveChangesAsync();
            await s.Db.OutboxMessages.Where(x => x.SubjectId == s.UserId).ExecuteUpdateAsync(p => p.SetProperty(x => x.CreatedAt, time));
            await UseAsync(s, x => x.RequestPasswordResetAsync(new() { Email = s.Email }));
            Assert.Equal(5, await s.Db.OutboxMessages.CountAsync(x => x.SubjectId == s.UserId && x.Kind == OutboxMessageKind.PasswordReset));
        });
    }

    [Fact]
    public async Task Verification_ShouldBeSentAfterRegistrationAndAgainOnRequest()
    {
        await WithCustomerAsync(async s =>
        {
            Assert.Equal("EMAIL_RECENTLY_SENT", (await ResendAsync()).Message);
            await s.Db.OutboxMessages.Where(x => x.SubjectId == s.UserId)
                .ExecuteUpdateAsync(p => p.SetProperty(x => x.CreatedAt, DateTime.UtcNow.AddMinutes(-2)));
            var old = await CodeAsync(s, "verify-email");
            await UseAsync(s, x => x.ResendEmailVerificationAsync(s.UserId));
            var code = await CodeAsync(s, "verify-email");
            await PostAsync(s, "verify-email", new { code = old }, HttpStatusCode.Conflict);
            await PostAsync(s, "verify-email", new { code }, HttpStatusCode.NoContent);
            await PostAsync(s, "verify-email", new { code }, HttpStatusCode.Conflict);
            Assert.True((await s.Db.Users.AsNoTracking().SingleAsync(x => x.Id == s.UserId)).IsEmailVerified);
            Assert.Equal("EMAIL_ALREADY_VERIFIED", (await ResendAsync()).Message);

            Task<BusinessException> ResendAsync()
                => Assert.ThrowsAsync<BusinessException>(() => UseAsync(s, x => x.ResendEmailVerificationAsync(s.UserId)));
        });
    }

    private static async Task PostAsync(State s, string action, object body, HttpStatusCode expected)
        => Assert.Equal(expected, (await s.Client.PostAsJsonAsync("/api/auth/" + action, body)).StatusCode);

    private static async Task UseAsync(State s, Func<IAccountRecoveryService, Task> action)
    {
        using var scope = s.Host.Services.CreateScope();
        await action(scope.ServiceProvider.GetRequiredService<IAccountRecoveryService>());
    }

    private static async Task<LoginResponseDto> LoginAsync(State s, string password)
    {
        using var scope = s.Host.Services.CreateScope();
        return await scope.ServiceProvider.GetRequiredService<IAuthService>()
            .LoginAsync(new LoginDto { Email = s.Email, Password = password });
    }

    private static async Task<HttpStatusCode> ProfileAsync(State s, string token)
    {
        using var request = new HttpRequestMessage(HttpMethod.Get, "/api/me/profile");
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
        return (await s.Client.SendAsync(request)).StatusCode;
    }

    // Sends what waits and reads the code from the newest mail with that link.
    private static async Task<string> CodeAsync(State s, string page)
    {
        using (var scope = s.Host.Services.CreateScope())
            await scope.ServiceProvider.GetRequiredService<IOutboxDispatcher>().RunAsync();
        var mail = s.Sender.Sent.Last(x => x.Text.Contains($"/{page}#"));
        Assert.Equal(s.Email, mail.To);
        return Regex.Match(mail.Text, $"https://shop\\.example\\.invalid/{page}#([A-Za-z0-9_-]{{43}})\\s").Groups[1].Value;
    }

    private static async Task WithCustomerAsync(Func<State, Task> action)
    {
        var connection = Environment.GetEnvironmentVariable("FLOWERSHOP_TEST_CONNECTION_STRING")
            ?? throw new InvalidOperationException("Missing FLOWERSHOP_TEST_CONNECTION_STRING.");
        using var factory = new TestApiFactory(connection);
        var sender = new FakeSender();
        using var host = factory.WithWebHostBuilder(builder => builder.ConfigureTestServices(services => services
            .AddSingleton<IEmailSender>(sender).AddSingleton(new ShopSite(new Uri("https://shop.example.invalid")))));
        using var client = host.CreateClient(new() { BaseAddress = new Uri("https://localhost") });
        using var scope = host.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<FlowerShopDbContext>();
        await db.OutboxMessages.ExecuteDeleteAsync();
        var email = $"recovery-{Guid.NewGuid():N}@example.invalid";
        var user = await scope.ServiceProvider.GetRequiredService<IAuthService>().RegisterAsync(new RegisterDto
            { FullName = "Recovery Test", Email = email, Password = OldPassword, ConfirmPassword = OldPassword });
        db.ChangeTracker.Clear();
        try
        {
            await action(new State(host, client, db, sender, user.UserId, email));
        }
        finally
        {
            db.ChangeTracker.Clear();
            await db.OutboxMessages.ExecuteDeleteAsync();
            await db.Users.Where(x => x.Id == user.UserId).ExecuteDeleteAsync();
        }
    }

    private sealed class FakeSender : IEmailSender
    {
        public List<EmailMessage> Sent { get; } = [];

        public Task SendAsync(EmailMessage message, CancellationToken cancellationToken = default)
        {
            Sent.Add(message);
            return Task.CompletedTask;
        }
    }

    private sealed record State(WebApplicationFactory<FlowerShop.API.Program> Host, HttpClient Client, FlowerShopDbContext Db,
        FakeSender Sender, Guid UserId, string Email);
}
