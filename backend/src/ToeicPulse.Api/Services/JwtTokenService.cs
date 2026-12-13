using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using Microsoft.IdentityModel.Tokens;
using ToeicPulse.Api.Domain;

namespace ToeicPulse.Api.Services;

public class JwtOptions
{
    public string Secret { get; set; } = "change-me-please-use-at-least-32-characters-long";
    public string Issuer { get; set; } = "toeicpulse";
    public string Audience { get; set; } = "toeicpulse-web";
    public int AccessMinutes { get; set; } = 120;
    public int RefreshDays { get; set; } = 7;
}

public class JwtTokenService
{
    private readonly JwtOptions _o;
    public JwtTokenService(JwtOptions o) => _o = o;

    public static SymmetricSecurityKey KeyFor(JwtOptions o) => new(Encoding.UTF8.GetBytes(o.Secret));

    public string CreateAccessToken(User user)
    {
        var claims = new[]
        {
            new Claim(JwtRegisteredClaimNames.Sub, user.Id.ToString()),
            new Claim(ClaimTypes.NameIdentifier, user.Id.ToString()),
            new Claim(ClaimTypes.Email, user.Email),
            new Claim(ClaimTypes.Role, user.Role),
        };
        var creds = new SigningCredentials(KeyFor(_o), SecurityAlgorithms.HmacSha256);
        var token = new JwtSecurityToken(_o.Issuer, _o.Audience, claims,
            expires: DateTime.UtcNow.AddMinutes(_o.AccessMinutes), signingCredentials: creds);
        return new JwtSecurityTokenHandler().WriteToken(token);
    }

    public RefreshToken CreateRefreshToken(int userId) => new()
    {
        UserId = userId,
        Token = Convert.ToBase64String(RandomNumberGenerator.GetBytes(48)),
        ExpiresAt = DateTime.UtcNow.AddDays(_o.RefreshDays)
    };
}
