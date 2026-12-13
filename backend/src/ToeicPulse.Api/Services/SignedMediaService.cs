using System.Security.Cryptography;
using System.Text;

namespace ToeicPulse.Api.Services;

public class MediaOptions
{
    public string SigningKey { get; set; } = "change-me-media-signing-key-32chars-min";
    public int TtlMinutes { get; set; } = 30;
}

/// <summary>Signed URL (HMAC-SHA256, hết hạn ngắn) cho audio/ảnh, không lộ URL công khai vĩnh viễn.</summary>
public class SignedMediaService
{
    private readonly byte[] _key;
    private readonly TimeSpan _ttl;
    private readonly Func<DateTimeOffset> _now;

    public SignedMediaService(MediaOptions options, Func<DateTimeOffset>? now = null)
    {
        _key = Encoding.UTF8.GetBytes(options.SigningKey);
        _ttl = TimeSpan.FromMinutes(options.TtlMinutes);
        _now = now ?? (() => DateTimeOffset.UtcNow);
    }

    public string? Url(string? relativePath)
    {
        if (string.IsNullOrWhiteSpace(relativePath)) return null;
        var path = relativePath.Replace('\\', '/').TrimStart('/');
        var expires = _now().Add(_ttl).ToUnixTimeSeconds();
        var sig = Sign(path, expires);
        return $"/api/media/{path}?expires={expires}&sig={sig}";
    }

    public bool Validate(string path, long expires, string? sig)
    {
        if (string.IsNullOrEmpty(sig)) return false;
        if (_now().ToUnixTimeSeconds() > expires) return false;
        var expected = Sign(path.Replace('\\', '/').TrimStart('/'), expires);
        return CryptographicOperations.FixedTimeEquals(Encoding.UTF8.GetBytes(expected), Encoding.UTF8.GetBytes(sig));
    }

    private string Sign(string path, long expires)
    {
        using var h = new HMACSHA256(_key);
        var hash = h.ComputeHash(Encoding.UTF8.GetBytes($"{path}|{expires}"));
        return Convert.ToHexString(hash).ToLowerInvariant();
    }
}
