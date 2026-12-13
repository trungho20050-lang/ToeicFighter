using System.Net.Http.Headers;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using Microsoft.EntityFrameworkCore;
using ToeicPulse.Api.Data;
using ToeicPulse.Api.Domain;
using ToeicPulse.Api.Dtos;

namespace ToeicPulse.Api.Services;

public sealed class SmsOptions
{
    public string Provider { get; set; } = "DevConsole"; // DevConsole | Twilio | eSMS
    public string TwilioAccountSid { get; set; } = "";
    public string TwilioAuthToken { get; set; } = "";
    public string TwilioFrom { get; set; } = "";
    public string EsmsApiKey { get; set; } = "";
    public string EsmsSecretKey { get; set; } = "";
    public string EsmsBrandname { get; set; } = "ToeicPulse";
}

public static class PhoneNumberHelper
{
    private static readonly Regex VnPhoneRegex = new(@"^(0|\+84)(3|5|7|8|9)\d{8}$", RegexOptions.Compiled);

    public static string? NormalizeVietnamPhone(string? raw)
    {
        if (string.IsNullOrWhiteSpace(raw)) return null;
        var compact = Regex.Replace(raw.Trim(), @"[\s\-\.\(\)]", "");
        if (compact.StartsWith("84") && compact.Length == 11) compact = "+" + compact;
        if (!VnPhoneRegex.IsMatch(compact)) return null;
        return compact.StartsWith("0") ? "+84" + compact[1..] : compact;
    }

    public static string Mask(string normalizedPhone)
    {
        if (normalizedPhone.Length < 6) return "****";
        return $"{normalizedPhone[..4]}****{normalizedPhone[^3..]}";
    }
}

public interface ISmsOtpSender
{
    Task<string> SendOtpAsync(string normalizedPhone, string code, CancellationToken ct = default);
}

public sealed class SmsOtpSender : ISmsOtpSender
{
    private readonly SmsOptions _opts;
    private readonly HttpClient _http;
    private readonly ILogger<SmsOtpSender> _log;

    public SmsOtpSender(SmsOptions opts, HttpClient http, ILogger<SmsOtpSender> log)
    {
        _opts = opts;
        _http = http;
        _log = log;
    }

    public async Task<string> SendOtpAsync(string normalizedPhone, string code, CancellationToken ct = default)
    {
        var message = $"[ToeicPulse] Ma OTP xac thuc Test nhanh cua ban la: {code}. Co hieu luc trong 5 phut.";

        if (_opts.Provider.Equals("Twilio", StringComparison.OrdinalIgnoreCase)
            && !string.IsNullOrWhiteSpace(_opts.TwilioAccountSid)
            && !string.IsNullOrWhiteSpace(_opts.TwilioAuthToken))
        {
            var req = new HttpRequestMessage(HttpMethod.Post, $"https://api.twilio.com/2010-04-01/Accounts/{_opts.TwilioAccountSid}/Messages.json");
            var basic = Convert.ToBase64String(Encoding.ASCII.GetBytes($"{_opts.TwilioAccountSid}:{_opts.TwilioAuthToken}"));
            req.Headers.Authorization = new AuthenticationHeaderValue("Basic", basic);
            req.Content = new FormUrlEncodedContent(new Dictionary<string, string>
            {
                ["To"] = normalizedPhone,
                ["From"] = _opts.TwilioFrom,
                ["Body"] = message
            });
            var resp = await _http.SendAsync(req, ct);
            resp.EnsureSuccessStatusCode();
            return "SMS_TWILIO";
        }

        if (_opts.Provider.Equals("eSMS", StringComparison.OrdinalIgnoreCase)
            && !string.IsNullOrWhiteSpace(_opts.EsmsApiKey)
            && !string.IsNullOrWhiteSpace(_opts.EsmsSecretKey))
        {
            var payload = new
            {
                ApiKey = _opts.EsmsApiKey,
                SecretKey = _opts.EsmsSecretKey,
                Phone = normalizedPhone.StartsWith("+84") ? "0" + normalizedPhone[3..] : normalizedPhone,
                Content = message,
                SmsType = "2",
                Brandname = _opts.EsmsBrandname
            };
            var resp = await _http.PostAsJsonAsync("https://rest.esms.vn/MainService.svc/json/SendMultipleMessage_V4_post_json/", payload, ct);
            resp.EnsureSuccessStatusCode();
            return "SMS_ESMS";
        }

        _log.LogInformation("[DEV SMS OTP] To {MaskedPhone} => OTP={Code} (valid 5m)", PhoneNumberHelper.Mask(normalizedPhone), code);
        return "DEV_SANDBOX";
    }
}

public sealed class OtpService
{
    public const int OtpTtlSeconds = 300;
    public const int ResendCooldownSeconds = 60;
    public const int MaxVerifyAttempts = 5;

    private readonly AppDbContext _db;
    private readonly ISmsOtpSender _sender;
    private readonly IWebHostEnvironment _env;

    public OtpService(AppDbContext db, ISmsOtpSender sender, IWebHostEnvironment env)
    {
        _db = db;
        _sender = sender;
        _env = env;
    }

    public async Task<(int StatusCode, object Body)> SendAsync(int userId, string? rawPhone, CancellationToken ct = default)
    {
        var phone = PhoneNumberHelper.NormalizeVietnamPhone(rawPhone);
        if (phone is null)
            return (422, new { code = "invalid_phone", message = "Số điện thoại Việt Nam không hợp lệ (ví dụ: 0912345678 hoặc +84912345678)." });

        var now = DateTime.UtcNow;
        var latest = await _db.PhoneOtps
            .Where(o => o.UserId == userId && o.PhoneNumber == phone)
            .OrderByDescending(o => o.CreatedAt)
            .FirstOrDefaultAsync(ct);

        if (latest is not null && (now - latest.CreatedAt).TotalSeconds < ResendCooldownSeconds)
        {
            var wait = ResendCooldownSeconds - (int)(now - latest.CreatedAt).TotalSeconds;
            return (429, new { code = "otp_cooldown", message = $"Vui lòng chờ {wait} giây trước khi gửi lại mã OTP.", retryAfterSec = wait });
        }

        var code = RandomNumberGenerator.GetInt32(100000, 1000000).ToString();
        var otp = new PhoneOtp
        {
            UserId = userId,
            PhoneNumber = phone,
            CodeHash = BCrypt.Net.BCrypt.HashPassword(code),
            ExpiresAt = now.AddSeconds(OtpTtlSeconds),
            CreatedAt = now,
        };
        _db.PhoneOtps.Add(otp);
        await _db.SaveChangesAsync(ct);

        var mode = await _sender.SendOtpAsync(phone, code, ct);
        string? preview = (mode == "DEV_SANDBOX" && !_env.IsProduction()) ? code : null;
        return (200, new SendOtpResult(PhoneNumberHelper.Mask(phone), OtpTtlSeconds, ResendCooldownSeconds, mode, preview));
    }

    public async Task<(int StatusCode, object Body)> VerifyAsync(User user, string? rawPhone, string? rawCode, CancellationToken ct = default)
    {
        var phone = PhoneNumberHelper.NormalizeVietnamPhone(rawPhone);
        var code = (rawCode ?? "").Trim();
        if (phone is null)
            return (422, new { code = "invalid_phone", message = "Số điện thoại không hợp lệ." });
        if (code.Length != 6 || !code.All(char.IsDigit))
            return (422, new { code = "invalid_otp_format", message = "Mã OTP phải gồm đúng 6 chữ số." });

        var otp = await _db.PhoneOtps
            .Where(o => o.UserId == user.Id && o.PhoneNumber == phone && !o.IsUsed)
            .OrderByDescending(o => o.CreatedAt)
            .FirstOrDefaultAsync(ct);

        if (otp is null)
            return (400, new { code = "otp_not_found", message = "Không tìm thấy mã OTP đang hiệu lực. Hãy bấm gửi lại mã." });
        if (otp.ExpiresAt < DateTime.UtcNow)
            return (400, new { code = "otp_expired", message = "Mã OTP đã hết hạn. Vui lòng yêu cầu mã mới." });
        if (otp.AttemptCount >= MaxVerifyAttempts)
            return (429, new { code = "otp_max_attempts", message = "Bạn đã nhập sai quá 5 lần. Vui lòng gửi lại mã OTP mới." });

        otp.AttemptCount++;
        if (!BCrypt.Net.BCrypt.Verify(code, otp.CodeHash))
        {
            await _db.SaveChangesAsync(ct);
            return (400, new { code = "otp_mismatch", message = $"Mã OTP chưa chính xác (còn {MaxVerifyAttempts - otp.AttemptCount} lần thử)." });
        }

        otp.IsUsed = true;
        user.PhoneNumber = phone;
        user.PhoneVerified = true;
        await _db.SaveChangesAsync(ct);
        return (200, AttemptService.ToDto(user));
    }
}
