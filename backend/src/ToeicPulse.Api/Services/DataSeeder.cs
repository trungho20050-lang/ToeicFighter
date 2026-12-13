using Microsoft.EntityFrameworkCore;
using ToeicPulse.Api.Data;
using ToeicPulse.Api.Domain;
using ToeicPulse.Api.Dtos;

namespace ToeicPulse.Api.Services;

public static class DataSeeder
{
    public static string? FindExamsDirectory(IConfiguration cfg, string contentRoot)
    {
        var configured = cfg["Content:ExamsPath"];
        if (!string.IsNullOrWhiteSpace(configured) && Directory.Exists(configured)) return configured;
        var dir = new DirectoryInfo(contentRoot);
        while (dir != null)
        {
            var candidate = Path.Combine(dir.FullName, "content", "exams");
            if (Directory.Exists(candidate)) return candidate;
            dir = dir.Parent;
        }
        return null;
    }

    public static async Task SeedAsync(IServiceProvider sp, IConfiguration cfg, string contentRoot, ILogger logger)
    {
        var db = sp.GetRequiredService<AppDbContext>();
        await db.Database.EnsureCreatedAsync();

        // Idempotent SQLite upgrade for existing local DBs
        if (db.Database.IsSqlite())
        {
            foreach (var sql in new[]
            {
                "ALTER TABLE Users ADD COLUMN AuthProvider TEXT NOT NULL DEFAULT 'LOCAL';",
                "ALTER TABLE Users ADD COLUMN PhoneNumber TEXT NULL;",
                "ALTER TABLE Users ADD COLUMN PhoneVerified INTEGER NOT NULL DEFAULT 0;",
            })
            {
                try { await db.Database.ExecuteSqlRawAsync(sql); } catch { /* column already exists */ }
            }
            await db.Database.ExecuteSqlRawAsync(@"
                CREATE TABLE IF NOT EXISTS PhoneOtps (
                    Id INTEGER NOT NULL CONSTRAINT PK_PhoneOtps PRIMARY KEY AUTOINCREMENT,
                    UserId INTEGER NOT NULL,
                    PhoneNumber TEXT NOT NULL,
                    CodeHash TEXT NOT NULL,
                    ExpiresAt TEXT NOT NULL,
                    AttemptCount INTEGER NOT NULL,
                    IsUsed INTEGER NOT NULL,
                    CreatedAt TEXT NOT NULL
                );
                CREATE INDEX IF NOT EXISTS IX_PhoneOtps_UserId_PhoneNumber_CreatedAt ON PhoneOtps (UserId, PhoneNumber, CreatedAt);");
        }

        // Optional admin bootstrap via configuration/env vars
        var adminEmail = cfg["Admin:Email"]?.Trim().ToLowerInvariant();
        var adminPassword = cfg["Admin:Password"];
        if (!string.IsNullOrWhiteSpace(adminEmail) && !string.IsNullOrWhiteSpace(adminPassword)
            && !await db.Users.AnyAsync(u => u.Email == adminEmail))
        {
            db.Users.Add(new User
            {
                Email = adminEmail,
                FullName = "Quản trị viên",
                PasswordHash = BCrypt.Net.BCrypt.HashPassword(adminPassword),
                Role = "ADMIN",
                Tier = "PRO",
                TargetScore = 900,
            });
            await db.SaveChangesAsync();
        }

        // Import published exam packs from content/exams
        var dir = FindExamsDirectory(cfg, contentRoot);
        if (dir != null)
        {
            var importer = new ExamImporterService(db);
            foreach (var file in Directory.GetFiles(dir, "*.json").OrderBy(f => f))
            {
                try
                {
                    var exam = Json.De<ExamJson?>(await File.ReadAllTextAsync(file), null);
                    if (exam == null || await importer.ExistsAsync(exam.Code)) continue;
                    var errors = ExamImporterService.Validate(exam);
                    if (errors.Count > 0)
                    {
                        logger.LogWarning("Bỏ qua {File}: {Errors}", Path.GetFileName(file), string.Join("; ", errors.Take(5)));
                        continue;
                    }
                    await importer.ImportAsync(exam);
                    logger.LogInformation("Đã nạp đề {Code}", exam.Code);
                }
                catch (Exception ex) { logger.LogError(ex, "Lỗi nạp đề {File}", file); }
            }
        }
    }
}
