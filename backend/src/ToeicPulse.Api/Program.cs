using System.Text;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.StaticFiles;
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
builder.Services.AddSingleton(jwt);
builder.Services.AddSingleton(media);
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

app.UseCors();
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
