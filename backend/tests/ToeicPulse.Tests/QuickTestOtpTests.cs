using System.Collections.Concurrent;
using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.AspNetCore.Hosting;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using ToeicPulse.Api.Services;
using Xunit;

namespace ToeicPulse.Tests;

public sealed class CapturingSmsSender : ISmsOtpSender
{
    public ConcurrentDictionary<string, string> LastCodes { get; } = new();

    public Task<bool> SendOtpAsync(string normalizedPhone, string code, CancellationToken ct = default)
    {
        LastCodes[normalizedPhone] = code;
        return Task.FromResult(true);
    }
}

public class QuickTestFactory : ToeicWebAppFactory
{
    public CapturingSmsSender SmsCapture { get; } = new();

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        base.ConfigureWebHost(builder);
        builder.ConfigureServices(services =>
        {
            services.RemoveAll<ISmsOtpSender>();
            services.AddSingleton<ISmsOtpSender>(SmsCapture);
        });
    }
}

public class QuickTestOtpTests : IClassFixture<QuickTestFactory>
{
    private readonly QuickTestFactory _factory;
    private readonly HttpClient _client;
    private static readonly JsonSerializerOptions JsonOpts = new(JsonSerializerDefaults.Web);

    public QuickTestOtpTests(QuickTestFactory factory)
    {
        _factory = factory;
        _client = factory.CreateClient();
    }

    [Theory]
    [InlineData("0912345678", "+84912345678")]
    [InlineData("0912 345 678", "+84912345678")]
    [InlineData("+84987654321", "+84987654321")]
    [InlineData("84351234567", "+84351234567")]
    public void NormalizeVietnamPhone_AcceptsValidNumbers(string input, string expected)
    {
        Assert.Equal(expected, PhoneNumberHelper.NormalizeVietnamPhone(input));
    }

    [Theory]
    [InlineData("")]
    [InlineData("12345")]
    [InlineData("0112345678")]
    [InlineData("abc0912345")]
    public void NormalizeVietnamPhone_RejectsInvalidNumbers(string input)
    {
        Assert.Null(PhoneNumberHelper.NormalizeVietnamPhone(input));
    }

    [Fact]
    public async Task QuickTest_EnforcesGoogleAuthAndPhoneOtp_NeverLeaksOtpInResponse_ThenAllowsStart()
    {
        // 1. Local email/password user is blocked from Quick Test (google_auth_required)
        var localEmail = $"local_{Guid.NewGuid():N}@toeicpulse.vn";
        var reg = await _client.PostAsJsonAsync("/api/auth/register", new { email = localEmail, password = "Password123!", fullName = "Local User" });
        reg.EnsureSuccessStatusCode();
        var regBody = await reg.Content.ReadFromJsonAsync<JsonElement>(JsonOpts);
        _client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", regBody.GetProperty("accessToken").GetString()!);

        var blockedLocal = await _client.PostAsJsonAsync("/api/quick-test/start", new { });
        Assert.Equal(HttpStatusCode.Forbidden, blockedLocal.StatusCode);
        var blockedLocalJson = await blockedLocal.Content.ReadFromJsonAsync<JsonElement>(JsonOpts);
        Assert.Equal("google_auth_required", blockedLocalJson.GetProperty("code").GetString());

        // 2. Google user without verified phone is blocked (phone_verification_required)
        var googleEmail = $"google_{Guid.NewGuid():N}@gmail.com";
        var gResp = await _client.PostAsJsonAsync("/api/auth/google", new { email = googleEmail, fullName = "Google Learner" });
        gResp.EnsureSuccessStatusCode();
        var gBody = await gResp.Content.ReadFromJsonAsync<JsonElement>(JsonOpts);
        Assert.Equal("GOOGLE", gBody.GetProperty("user").GetProperty("authProvider").GetString());
        Assert.False(gBody.GetProperty("user").GetProperty("phoneVerified").GetBoolean());
        _client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", gBody.GetProperty("accessToken").GetString()!);

        var blockedPhone = await _client.PostAsJsonAsync("/api/quick-test/start", new { });
        Assert.Equal(HttpStatusCode.Forbidden, blockedPhone.StatusCode);
        var blockedPhoneJson = await blockedPhone.Content.ReadFromJsonAsync<JsonElement>(JsonOpts);
        Assert.Equal("phone_verification_required", blockedPhoneJson.GetProperty("code").GetString());

        // 3. Invalid phone returns 422
        var badPhone = await _client.PostAsJsonAsync("/api/auth/phone/send-otp", new { phoneNumber = "12345" });
        Assert.Equal(HttpStatusCode.UnprocessableEntity, badPhone.StatusCode);

        // 4. Send valid OTP — verify OTP is NOT leaked in HTTP response
        var sendResp = await _client.PostAsJsonAsync("/api/auth/phone/send-otp", new { phoneNumber = "0912345678" });
        sendResp.EnsureSuccessStatusCode();
        var sendRaw = await sendResp.Content.ReadAsStringAsync();
        Assert.True(_factory.SmsCapture.LastCodes.TryGetValue("+84912345678", out var otpCode));
        Assert.Equal(6, otpCode!.Length);
        Assert.DoesNotContain(otpCode, sendRaw);

        // 5. Wrong OTP rejected (400)
        var wrongCode = otpCode == "000000" ? "111111" : "000000";
        var wrongResp = await _client.PostAsJsonAsync("/api/auth/phone/verify-otp", new { phoneNumber = "0912345678", code = wrongCode });
        Assert.Equal(HttpStatusCode.BadRequest, wrongResp.StatusCode);

        // 6. Correct OTP verifies phone
        var okResp = await _client.PostAsJsonAsync("/api/auth/phone/verify-otp", new { phoneNumber = "0912345678", code = otpCode });
        okResp.EnsureSuccessStatusCode();
        var verifiedUser = await okResp.Content.ReadFromJsonAsync<JsonElement>(JsonOpts);
        Assert.True(verifiedUser.GetProperty("phoneVerified").GetBoolean());
        Assert.Equal("+84912345678", verifiedUser.GetProperty("phoneNumber").GetString());

        // 7. Quick Test now starts cleanly!
        var startResp = await _client.PostAsJsonAsync("/api/quick-test/start", new { });
        startResp.EnsureSuccessStatusCode();
        var startBody = await startResp.Content.ReadFromJsonAsync<JsonElement>(JsonOpts);
        Assert.Equal(14, startBody.GetProperty("total").GetInt32());
        Assert.True(startBody.GetProperty("question").GetProperty("id").GetInt32() > 0);
    }
}
