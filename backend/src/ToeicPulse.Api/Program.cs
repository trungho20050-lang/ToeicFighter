using System.Diagnostics;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using ToeicPulse.Api.Data;
using ToeicPulse.Api.Services;

var builder = WebApplication.CreateBuilder(args);
var cfg = builder.Configuration;

if (string.IsNullOrEmpty(Environment.GetEnvironmentVariable("ASPNETCORE_URLS")) && string.IsNullOrEmpty(cfg["urls"]))
    builder.WebHost.UseUrls("http://localhost:5000");

// ---- Options ----
var jwt = new JwtOptions();
cfg.GetSection("Jwt").Bind(jwt);
var media = new MediaOptions();
cfg.GetSection("Media").Bind(media);

if (builder.Environment.IsProduction())
{
    if (jwt.Secret.StartsWith("change-me", StringComparison.OrdinalIgnoreCase) || jwt.Secret.Length < 32)
        throw new InvalidOperationException("Production requires a strong Jwt:Secret (>= 32 chars) via environment variables.");
    if (media.SigningKey.StartsWith("change-me", StringComparison.OrdinalIgnoreCase) || media.SigningKey.Length < 32)
        throw new InvalidOperationException("Production requires a strong Media:SigningKey (>= 32 chars) via environment variables.");
}

builder.Services.AddSingleton(jwt);
builder.Services.AddSingleton(media);
var sms = new SmsOptions();
cfg.GetSection("SMS").Bind(sms);
builder.Services.AddSingleton(sms);
builder.Services.AddHttpClient<ISmsOtpSender, SmsOtpSender>();
builder.Services.AddScoped<OtpService>();
builder.Services.AddSingleton(new SignedMediaService(media));
builder.Services.AddSingleton<JwtTokenService>();

// ---- Database (Sqlite | Postgres) ----
var dbProvider = cfg["Database:Provider"] ?? "Sqlite";
var conn = cfg["Database:ConnectionString"] ?? "Data Source=toeicpulse.db";
builder.Services.AddDbContext<AppDbContext>(o =>
{
    if (dbProvider.Equals("Postgres", StringComparison.OrdinalIgnoreCase)) o.UseNpgsql(conn);
    else o.UseSqlite(conn);
});

// ---- Cache (Memory | Redis) ----
if ((cfg["Cache:Provider"] ?? "Memory").Equals("Redis", StringComparison.OrdinalIgnoreCase))
    builder.Services.AddStackExchangeRedisCache(o => o.Configuration = cfg["Cache:RedisConnection"] ?? "localhost:6379");
else
    builder.Services.AddDistributedMemoryCache();

// ---- AI sidecar ----
builder.Services.AddHttpClient<AiSidecarClient>(c =>
{
    c.BaseAddress = new Uri(cfg["AiSidecar:BaseUrl"] ?? "http://localhost:8001");
    c.Timeout = TimeSpan.FromSeconds(25);
});

builder.Services.AddScoped<ExplanationService>();
builder.Services.AddScoped<AttemptService>();
builder.Services.AddScoped<ExamImporterService>();

// ---- Rate Limiting (security-review skill) ----
builder.Services.AddRateLimiter(o =>
{
    o.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    o.GlobalLimiter = PartitionedRateLimiter.Create<HttpContext, string>(ctx =>
    {
        var ip = ctx.Connection.RemoteIpAddress?.ToString() ?? "local";
        var path = ctx.Request.Path.Value ?? "";
        var isExpensive = path.StartsWith("/api/ai/", StringComparison.OrdinalIgnoreCase)
            || path.StartsWith("/api/auth/", StringComparison.OrdinalIgnoreCase);
        return RateLimitPartition.GetFixedWindowLimiter(
            partitionKey: $"{ip}:{(isExpensive ? "strict" : "std")}",
            factory: _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = isExpensive ? 60 : 240,
                Window = TimeSpan.FromMinutes(1),
                QueueLimit = 0,
            });
    });
});

// ---- Auth ----
builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme).AddJwtBearer(o =>
{
    o.TokenValidationParameters = new TokenValidationParameters
    {
        ValidateIssuer = true, ValidIssuer = jwt.Issuer,
        ValidateAudience = true, ValidAudience = jwt.Audience,
        ValidateIssuerSigningKey = true, IssuerSigningKey = JwtTokenService.KeyFor(jwt),
        ValidateLifetime = true, ClockSkew = TimeSpan.FromMinutes(1)
    };
});
builder.Services.AddAuthorization();

builder.Services.AddCors(o => o.AddDefaultPolicy(p => p
    .WithOrigins(cfg.GetSection("Cors:Origins").Get<string[]>() ?? new[] { "http://localhost:3000", "http://127.0.0.1:3000" })
    .AllowAnyHeader().AllowAnyMethod()));

builder.Services.AddControllers().AddJsonOptions(o => o.JsonSerializerOptions.PropertyNameCaseInsensitive = true);

var app = builder.Build();

// ---- Request timing middleware (dotnet-patterns skill, no sensitive data logged) ----
app.Use(async (ctx, next) =>
{
    var sw = Stopwatch.StartNew();
    try { await next(); }
    finally
    {
        sw.Stop();
        var log = ctx.RequestServices.GetRequiredService<ILoggerFactory>().CreateLogger("HttpTiming");
        log.LogInformation("{Method} {Path} -> {StatusCode} ({ElapsedMs}ms)",
            ctx.Request.Method, ctx.Request.Path.Value, ctx.Response.StatusCode, sw.ElapsedMilliseconds);
    }
});

app.UseCors();
app.UseRateLimiter();
app.UseAuthentication();
app.UseAuthorization();
app.MapControllers();
app.MapGet("/health", () => Results.Ok(new { status = "ok" }));

using (var scope = app.Services.CreateScope())
{
    var logger = scope.ServiceProvider.GetRequiredService<ILoggerFactory>().CreateLogger("Seeder");
    await DataSeeder.SeedAsync(scope.ServiceProvider, cfg, app.Environment.ContentRootPath, logger);
}

app.Run();

public partial class Program { }
