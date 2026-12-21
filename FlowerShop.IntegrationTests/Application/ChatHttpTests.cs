using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using FlowerShop.Application.Common.Realtime;
using FlowerShop.Application.DTOs.Auth;
using FlowerShop.Application.DTOs.Chat;
using FlowerShop.Domain.Entities;
using FlowerShop.Domain.Enums;
using FlowerShop.Infrastructure.Data;
using FlowerShop.IntegrationTests.Helpers;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Xunit;

namespace FlowerShop.IntegrationTests.Application;

public sealed class ChatHttpTests
{
    private const string Mine = "/api/chat", Shop = "/api/admin/chat";
    private const string Password = "TestPassword#2026";
    private static readonly TimeSpan Limit = TimeSpan.FromSeconds(10);

    [Fact]
    public async Task Conversation_ShouldReachOnlyItsTwoSides()
    {
        await WithFixtureAsync(async f =>
        {
            var before = await GetAsync<ChatUnreadDto>(f.Admin, Shop + "/unread");
            var first = await SendAsync(f.Alice, Mine + "/messages", "  Shop còn hoa hồng không?  ");
            Assert.False(first.FromShop);
            Assert.Equal("Shop còn hoa hồng không?", first.Content);
            Assert.Equal(DateTimeKind.Utc, first.CreatedAtUtc.Kind);
            await SendAsync(f.Alice, Mine + "/messages", "Mình cần giao chiều nay.");
            await SendAsync(f.Bob, Mine + "/messages", "Tư vấn giúp mình.");

            // Several customers at once are counted together for one popup.
            var unread = await GetAsync<ChatUnreadDto>(f.Admin, Shop + "/unread");
            Assert.Equal(before.MessageCount + 3, unread.MessageCount);
            Assert.Equal(before.CustomerCount + 2, unread.CustomerCount);
            Assert.Equal(f.BobId, unread.CustomerId);
            Assert.Equal("Tư vấn giúp mình.", unread.LatestMessage?.Content);

            var list = await GetAsync<ChatPageDto<ChatConversationDto>>(f.Admin, Shop + "/conversations");
            Assert.Equal([f.BobId, f.AliceId], list.Items.Take(2).Select(x => x.CustomerId));
            Assert.Equal(2, list.Items[1].UnreadCount);
            Assert.Equal("Mình cần giao chiều nay.", list.Items[1].LastMessage.Content);
            var one = await GetAsync<ChatPageDto<ChatConversationDto>>(f.Admin, $"{Shop}/conversations?customerId={f.AliceId}");
            Assert.Equal(f.AliceId, Assert.Single(one.Items).CustomerId);

            var aliceUrl = $"{Shop}/conversations/{f.AliceId}";
            Assert.Equal(2, (await MarkAsync(f.Admin, aliceUrl + "/read")).MarkedCount);
            Assert.Equal(0, (await MarkAsync(f.Admin, aliceUrl + "/read")).MarkedCount);
            Assert.Equal(before.MessageCount + 1, (await GetAsync<ChatUnreadDto>(f.Admin, Shop + "/unread")).MessageCount);

            // The customer never marks their own messages, and Bob sees nothing of Alice.
            var answer = await SendAsync(f.Admin, aliceUrl + "/messages", "Dạ còn ạ.");
            Assert.True(answer.FromShop);
            Assert.Equal(1, (await GetAsync<ChatUnreadDto>(f.Alice, Mine + "/unread")).MessageCount);
            Assert.Equal(0, (await GetAsync<ChatUnreadDto>(f.Bob, Mine + "/unread")).MessageCount);
            Assert.Single((await GetAsync<ChatPageDto<ChatMessageDto>>(f.Bob, $"{Mine}/messages?customerId={f.AliceId}")).Items);
            Assert.Equal(1, (await MarkAsync(f.Alice, Mine + "/read")).MarkedCount);

            var newest = await GetAsync<ChatPageDto<ChatMessageDto>>(f.Alice, Mine + "/messages?page=1&pageSize=2");
            Assert.Equal(3, newest.TotalCount);
            Assert.Equal(2, newest.TotalPages);
            Assert.Equal(answer.MessageId, newest.Items[0].MessageId);
            Assert.All(newest.Items, x => Assert.True(x.IsRead));
            var older = await GetAsync<ChatPageDto<ChatMessageDto>>(f.Alice, Mine + "/messages?page=2&pageSize=2");
            Assert.Equal(first.MessageId, Assert.Single(older.Items).MessageId);
        });
    }

    [Fact]
    public async Task InvalidRequests_ShouldBeRefusedWithoutARow()
    {
        await WithFixtureAsync(async f =>
        {
            foreach (var content in new[] { null, "", "   ", new string('a', 1001) })
            {
                using var response = await f.Alice.PostAsJsonAsync(Mine + "/messages", new { content });
                Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
            }
            foreach (var id in new[] { Guid.NewGuid(), f.AdminId })
            {
                using var response = await f.Admin.PostAsJsonAsync($"{Shop}/conversations/{id}/messages", new { content = "Xin chào" });
                Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
                Assert.Equal("CUSTOMER_NOT_FOUND", (await response.Content.ReadFromJsonAsync<ProblemDetails>())?.Detail);
            }
            foreach (var query in new[] { "page=0", "pageSize=0", "pageSize=51", "page=2147483647&pageSize=50" })
            {
                using var response = await f.Alice.GetAsync(Mine + "/messages?" + query);
                Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
            }
            Assert.False(await f.Db.ChatMessages.AnyAsync(x => x.CustomerId == f.AliceId));
        });
    }

    [Fact]
    public async Task Events_ShouldSignalTheShopAndTheRightCustomerAtOnce()
    {
        await WithFixtureAsync(async f =>
        {
            using var shop = await EventReader.OpenAsync(f.Admin, Shop + "/events");
            using var alice = await EventReader.OpenAsync(f.Alice, Mine + "/events");
            using var bob = await EventReader.OpenAsync(f.Bob, Mine + "/events");
            // Every connection starts with one signal.
            foreach (var reader in new[] { shop, alice, bob }) Assert.Equal(ChatSignals.Changed, await reader.NextAsync());

            await SendAsync(f.Alice, Mine + "/messages", "Shop ơi");
            Assert.Equal(ChatSignals.Changed, await shop.NextAsync());
            Assert.Equal(ChatSignals.Changed, await alice.NextAsync());

            await SendAsync(f.Admin, $"{Shop}/conversations/{f.AliceId}/messages", "Dạ shop nghe");
            Assert.Equal(ChatSignals.Changed, await shop.NextAsync());
            Assert.Equal(ChatSignals.Changed, await alice.NextAsync());

            // Bob's only signal is the one for his own answer.
            var next = bob.NextAsync();
            Assert.False(next.IsCompleted);
            await SendAsync(f.Admin, $"{Shop}/conversations/{f.BobId}/messages", "Chào bạn");
            Assert.Equal(ChatSignals.Changed, await next);
        });
    }

    [Fact]
    public async Task ParallelReadsAndWrites_ShouldAllSucceed()
    {
        await WithFixtureAsync(async f =>
        {
            var conversation = $"{Shop}/conversations/{f.AliceId}";
            for (var round = 0; round < 5; round++)
            {
                await Task.WhenAll(
                    SendAsync(f.Alice, Mine + "/messages", "Khách nhắn"),
                    SendAsync(f.Admin, conversation + "/messages", "Shop trả lời"),
                    MarkAsync(f.Admin, conversation + "/read"),
                    MarkAsync(f.Admin, conversation + "/read"),
                    MarkAsync(f.Alice, Mine + "/read"),
                    GetAsync<ChatUnreadDto>(f.Admin, Shop + "/unread"),
                    GetAsync<ChatPageDto<ChatConversationDto>>(f.Admin, Shop + "/conversations"));
            }
            Assert.Equal(10, await f.Db.ChatMessages.CountAsync(x => x.CustomerId == f.AliceId));
        });
    }

    [Fact]
    public async Task Signals_ShouldMergeABurstAndEndWithTheToken()
    {
        var signals = new ChatSignals();
        var customer = Guid.NewGuid();
        await using (var listener = signals.ListenAsync(null, DateTimeOffset.UtcNow.AddMinutes(1)).GetAsyncEnumerator())
        {
            Assert.True(await listener.MoveNextAsync());
            for (var i = 0; i < 50; i++) signals.Publish(customer);
            Assert.True(await listener.MoveNextAsync());
            Assert.Equal(ChatSignals.Changed, listener.Current);
            var next = listener.MoveNextAsync().AsTask();
            await Task.Delay(100);
            Assert.False(next.IsCompleted);
            signals.Publish(customer);
            Assert.True(await next.WaitAsync(Limit));
        }

        var received = new List<string>();
        await foreach (var signal in signals.ListenAsync(customer, DateTimeOffset.UtcNow.AddMilliseconds(200)))
            received.Add(signal);
        Assert.Equal(ChatSignals.Changed, received[0]);
        Assert.All(received.Skip(1), x => Assert.Equal(ChatSignals.Idle, x));
    }

    private sealed class EventReader(HttpResponseMessage response, StreamReader reader) : IDisposable
    {
        public static async Task<EventReader> OpenAsync(HttpClient client, string url)
        {
            var response = await client.GetAsync(url, HttpCompletionOption.ResponseHeadersRead);
            Assert.Equal(HttpStatusCode.OK, response.StatusCode);
            Assert.Equal("text/event-stream", response.Content.Headers.ContentType?.MediaType);
            return new(response, new StreamReader(await response.Content.ReadAsStreamAsync()));
        }

        public async Task<string> NextAsync()
        {
            while (await reader.ReadLineAsync().WaitAsync(Limit) is { } line)
                if (line.StartsWith("data: ", StringComparison.Ordinal)) return line[6..];
            throw new EndOfStreamException();
        }

        public void Dispose()
        {
            reader.Dispose();
            response.Dispose();
        }
    }

    private static async Task<ChatMessageDto> SendAsync(HttpClient client, string url, string content)
    {
        using var response = await client.PostAsJsonAsync(url, new { content });
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        return Assert.IsType<ChatMessageDto>(await response.Content.ReadFromJsonAsync<ChatMessageDto>());
    }

    private static async Task<ChatReadResultDto> MarkAsync(HttpClient client, string url)
    {
        using var response = await client.PatchAsync(url, null);
        return await ReadAsync<ChatReadResultDto>(response);
    }

    private static async Task<T> GetAsync<T>(HttpClient client, string url)
    {
        using var response = await client.GetAsync(url);
        Assert.True(response.Headers.CacheControl?.NoStore);
        return await ReadAsync<T>(response);
    }

    private static async Task<T> ReadAsync<T>(HttpResponseMessage response)
    {
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        return Assert.IsType<T>(await response.Content.ReadFromJsonAsync<T>());
    }

    private static async Task WithFixtureAsync(Func<Fixture, Task> action)
    {
        var connection = Environment.GetEnvironmentVariable("FLOWERSHOP_TEST_CONNECTION_STRING")
            ?? throw new InvalidOperationException("Missing FLOWERSHOP_TEST_CONNECTION_STRING.");
        using var factory = new TestApiFactory(connection);
        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<FlowerShopDbContext>();
        var hasher = scope.ServiceProvider.GetRequiredService<IPasswordHasher<User>>();
        var users = new[] { UserRole.Customer, UserRole.Customer, UserRole.Admin }.Select(role =>
        {
            var user = new User { FullName = "Chat HTTP Test", Email = $"chat-{Guid.NewGuid():N}@example.invalid", Role = role };
            user.PasswordHash = hasher.HashPassword(user, Password);
            return user;
        }).ToArray();
        var ids = users.Select(x => x.Id).ToArray();
        var clients = new List<HttpClient>();
        try
        {
            db.AddRange(users);
            await db.SaveChangesAsync();
            db.ChangeTracker.Clear();
            foreach (var user in users)
            {
                var client = factory.CreateClient(new() { BaseAddress = new Uri("https://localhost"), AllowAutoRedirect = false });
                clients.Add(client);
                using var login = await client.PostAsJsonAsync("/api/auth/login", new LoginDto { Email = user.Email, Password = Password });
                client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer",
                    (await ReadAsync<LoginResponseDto>(login)).AccessToken);
            }
            await action(new Fixture(db, clients[0], clients[1], clients[2], ids[0], ids[1], ids[2]));
        }
        finally
        {
            clients.ForEach(x => x.Dispose());
            db.ChangeTracker.Clear();
            await db.ChatMessages.Where(x => ids.Contains(x.CustomerId)).ExecuteDeleteAsync();
            await db.Users.Where(x => ids.Contains(x.Id)).ExecuteDeleteAsync();
        }
    }

    private sealed record Fixture(FlowerShopDbContext Db, HttpClient Alice, HttpClient Bob, HttpClient Admin,
        Guid AliceId, Guid BobId, Guid AdminId);
}
