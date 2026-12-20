namespace FlowerShop.Infrastructure.Email;

// Holds a secret: never log or serialize.
public sealed class EmailSettings(string host, int port, string user, string password, string fromAddress)
{
    public string Host { get; } = host;
    public int Port { get; } = port;
    public string User { get; } = user;
    public string Password { get; } = password;
    public string FromAddress { get; } = fromAddress;
}
