using System.Buffers.Text;
using System.Security.Cryptography;
using System.Text;
using FlowerShop.Domain.Enums;

namespace FlowerShop.Application.Common.Messaging;

// 256 random bits, so a plain hash is enough: the code cannot be guessed.
internal static class AccountCode
{
    internal static (string Code, byte[] Hash) Create()
    {
        var code = Base64Url.EncodeToString(RandomNumberGenerator.GetBytes(32));
        return (code, Hash(code));
    }

    internal static byte[] Hash(string code) => SHA256.HashData(Encoding.UTF8.GetBytes(code));

    internal static TimeSpan LifetimeOf(AccountTokenPurpose purpose) => purpose == AccountTokenPurpose.ResetPassword
        ? TimeSpan.FromMinutes(30) : TimeSpan.FromHours(24);
}
