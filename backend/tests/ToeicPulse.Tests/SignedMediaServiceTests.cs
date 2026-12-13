using ToeicPulse.Api.Services;
using Xunit;

namespace ToeicPulse.Tests;

public class SignedMediaServiceTests
{
    [Fact]
    public void ValidUrl_PassesValidationBeforeExpiry()
    {
        var now = new DateTimeOffset(2026, 12, 13, 12, 0, 0, TimeSpan.Zero);
        var svc = new SignedMediaService(new MediaOptions { SigningKey = "test-signing-key-32-characters-long!", TtlMinutes = 30 }, () => now);

        var url = svc.Url("audio/tp1-p1-g1.wav");
        Assert.NotNull(url);

        var uri = new Uri("http://localhost" + url);
        var query = System.Web.HttpUtility.ParseQueryString(uri.Query);
        var expires = long.Parse(query["expires"]!);
        var sig = query["sig"]!;

        Assert.True(svc.Validate("audio/tp1-p1-g1.wav", expires, sig));
    }

    [Fact]
    public void TamperedPathOrSignature_FailsValidation()
    {
        var now = new DateTimeOffset(2026, 12, 13, 12, 0, 0, TimeSpan.Zero);
        var svc = new SignedMediaService(new MediaOptions { SigningKey = "test-signing-key-32-characters-long!", TtlMinutes = 30 }, () => now);

        var url = svc.Url("audio/tp1-p1-g1.wav")!;
        var query = System.Web.HttpUtility.ParseQueryString(new Uri("http://localhost" + url).Query);
        var expires = long.Parse(query["expires"]!);
        var sig = query["sig"]!;

        Assert.False(svc.Validate("audio/tp1-p1-g2.wav", expires, sig));
        Assert.False(svc.Validate("audio/tp1-p1-g1.wav", expires, "0000" + sig[4..]));
    }

    [Fact]
    public void ExpiredUrl_FailsValidation()
    {
        var current = new DateTimeOffset(2026, 12, 13, 12, 0, 0, TimeSpan.Zero);
        var svc = new SignedMediaService(new MediaOptions { SigningKey = "test-signing-key-32-characters-long!", TtlMinutes = 30 }, () => current);

        var url = svc.Url("images/p1-office-meeting.svg")!;
        var query = System.Web.HttpUtility.ParseQueryString(new Uri("http://localhost" + url).Query);
        var expires = long.Parse(query["expires"]!);
        var sig = query["sig"]!;

        current = current.AddMinutes(31);
        Assert.False(svc.Validate("images/p1-office-meeting.svg", expires, sig));
    }
}
