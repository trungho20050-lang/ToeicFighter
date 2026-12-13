using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using ToeicPulse.Api.Data;
using ToeicPulse.Api.Domain;
using ToeicPulse.Api.Dtos;
using ToeicPulse.Api.Services;

namespace ToeicPulse.Api.Controllers;

[ApiController]
public abstract class ApiBase : ControllerBase
{
    protected int UserId => int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
}

[Route("api")]
public class AuthController : ApiBase
{
    private readonly AppDbContext _db;
    private readonly JwtTokenService _jwt;
    private readonly OtpService _otp;
    public AuthController(AppDbContext db, JwtTokenService jwt, OtpService otp) { _db = db; _jwt = jwt; _otp = otp; }

    private async Task<AuthResult> IssueAsync(User u)
    {
        var rt = _jwt.CreateRefreshToken(u.Id);
        _db.RefreshTokens.Add(rt);
        await _db.SaveChangesAsync();
        return new AuthResult(_jwt.CreateAccessToken(u), rt.Token, AttemptService.ToDto(u));
    }

    [HttpPost("auth/register")]
    public async Task<IActionResult> Register(RegisterRequest r)
    {
        var email = (r.Email ?? "").Trim().ToLowerInvariant();
        if (!email.Contains('@')) return BadRequest(new { error = "Email không hợp lệ." });
        if ((r.Password ?? "").Length < 6) return BadRequest(new { error = "Mật khẩu tối thiểu 6 ký tự." });
        if (await _db.Users.AnyAsync(u => u.Email == email)) return Conflict(new { error = "Email đã được đăng ký." });
        var user = new User
        {
            Email = email, FullName = string.IsNullOrWhiteSpace(r.FullName) ? email.Split('@')[0] : r.FullName.Trim(),
            PasswordHash = BCrypt.Net.BCrypt.HashPassword(r.Password), TargetScore = Math.Clamp(r.TargetScore ?? 650, 250, 990), ExamDate = r.ExamDate
        };
        _db.Users.Add(user);
        await _db.SaveChangesAsync();
        return Ok(await IssueAsync(user));
    }

    [HttpPost("auth/login")]
    public async Task<IActionResult> Login(LoginRequest r)
    {
        var email = (r.Email ?? "").Trim().ToLowerInvariant();
        var user = await _db.Users.FirstOrDefaultAsync(u => u.Email == email);
        if (user == null || !BCrypt.Net.BCrypt.Verify(r.Password ?? "", user.PasswordHash))
            return Unauthorized(new { error = "Sai email hoặc mật khẩu." });
        return Ok(await IssueAsync(user));
    }

    [HttpPost("auth/google")]
    public async Task<IActionResult> Google(GoogleRequest r)
    {
        var email = (r.Email ?? "").Trim().ToLowerInvariant();
        if (!email.Contains('@'))
            return BadRequest(new { code = "invalid_google_email", message = "Thiếu thông tin email xác thực từ Google." });

        var user = await _db.Users.FirstOrDefaultAsync(u => u.Email == email);
        if (user == null)
        {
            user = new User
            {
                Email = email,
                FullName = string.IsNullOrWhiteSpace(r.FullName) ? email.Split('@')[0] : r.FullName.Trim(),
                AuthProvider = "GOOGLE",
                PasswordHash = BCrypt.Net.BCrypt.HashPassword(Guid.NewGuid().ToString("N"))
            };
            _db.Users.Add(user);
            await _db.SaveChangesAsync();
        }
        else if (user.AuthProvider != "GOOGLE")
        {
            user.AuthProvider = "GOOGLE";
            await _db.SaveChangesAsync();
        }
        return Ok(await IssueAsync(user));
    }

    [Authorize, HttpPost("auth/phone/send-otp")]
    public async Task<IActionResult> SendPhoneOtp(SendOtpRequest r, CancellationToken ct)
    {
        var user = await _db.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == UserId, ct);
        if (user == null) return Unauthorized();
        if (user.AuthProvider != "GOOGLE")
            return StatusCode(403, new { code = "google_auth_required", message = "Vui lòng đăng nhập bằng tài khoản Google trước khi xác thực số điện thoại." });

        var (status, body) = await _otp.SendAsync(UserId, r.PhoneNumber, ct);
        return StatusCode(status, body);
    }

    [Authorize, HttpPost("auth/phone/verify-otp")]
    public async Task<IActionResult> VerifyPhoneOtp(VerifyOtpRequest r, CancellationToken ct)
    {
        var user = await _db.Users.FirstOrDefaultAsync(u => u.Id == UserId, ct);
        if (user == null) return Unauthorized();
        if (user.AuthProvider != "GOOGLE")
            return StatusCode(403, new { code = "google_auth_required", message = "Vui lòng đăng nhập bằng tài khoản Google trước khi xác thực số điện thoại." });

        var (status, body) = await _otp.VerifyAsync(user, r.PhoneNumber, r.Code, ct);
        return StatusCode(status, body);
    }

    [HttpPost("auth/refresh")]
    public async Task<IActionResult> Refresh(RefreshRequest r)
    {
        var rt = await _db.RefreshTokens.FirstOrDefaultAsync(t => t.Token == r.RefreshToken);
        if (rt == null || rt.Revoked || rt.ExpiresAt < DateTime.UtcNow) return Unauthorized(new { error = "Refresh token không hợp lệ." });
        rt.Revoked = true;
        var user = await _db.Users.FindAsync(rt.UserId);
        if (user == null) return Unauthorized();
        return Ok(await IssueAsync(user));
    }

    [HttpPost("auth/logout")]
    public async Task<IActionResult> Logout([FromBody] LogoutRequest? r, CancellationToken ct)
    {
        if (!string.IsNullOrWhiteSpace(r?.RefreshToken))
        {
            var rt = await _db.RefreshTokens.FirstOrDefaultAsync(t => t.Token == r.RefreshToken, ct);
            if (rt != null) rt.Revoked = true;
        }
        if (User.Identity?.IsAuthenticated == true)
        {
            var active = await _db.RefreshTokens.Where(t => t.UserId == UserId && !t.Revoked).ToListAsync(ct);
            foreach (var t in active) t.Revoked = true;
        }
        await _db.SaveChangesAsync(ct);
        return NoContent();
    }

    [Authorize, HttpGet("users/me")]
    public async Task<IActionResult> Me()
    {
        var user = await _db.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == UserId);
        return user == null ? Unauthorized() : Ok(AttemptService.ToDto(user));
    }

    [Authorize, HttpPut("users/me/goals")]
    public async Task<IActionResult> Goals(GoalsRequest r)
    {
        var user = await _db.Users.FindAsync(UserId);
        if (user == null) return Unauthorized();
        user.TargetScore = Math.Clamp(r.TargetScore, 250, 990);
        user.ExamDate = r.ExamDate;
        await _db.SaveChangesAsync();
        return Ok(AttemptService.ToDto(user));
    }
}
