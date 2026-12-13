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

        // Idempotent SQLite upgrade for existing local dev DBs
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

        // ---- Users ----
        if (!await db.Users.AnyAsync(u => u.Email == "demo@toeicpulse.vn"))
        {
            db.Users.Add(new User
            {
                Email = "demo@toeicpulse.vn", FullName = "Học viên Demo", PasswordHash = BCrypt.Net.BCrypt.HashPassword("ToeicPulse123!"),
                Tier = "PRO", TargetScore = 750, ExamDate = DateTime.UtcNow.Date.AddDays(60), HasCompletedPlacement = true
            });
        }
        if (!await db.Users.AnyAsync(u => u.Email == "admin@toeicpulse.vn"))
        {
            db.Users.Add(new User
            {
                Email = "admin@toeicpulse.vn", FullName = "Quản trị viên", PasswordHash = BCrypt.Net.BCrypt.HashPassword("AdminPulse123!"),
                Role = "ADMIN", Tier = "PRO", TargetScore = 900
            });
        }
        await db.SaveChangesAsync();

        // ---- Exams from content/exams ----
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
                    if (errors.Count > 0) { logger.LogWarning("Bỏ qua {File}: {Errors}", Path.GetFileName(file), string.Join("; ", errors.Take(5))); continue; }
                    await importer.ImportAsync(exam);
                    logger.LogInformation("Đã nạp đề {Code}", exam.Code);
                }
                catch (Exception ex) { logger.LogError(ex, "Lỗi nạp đề {File}", file); }
            }
        }

        await SeedDemoActivityAsync(sp, db);
    }

    private static async Task SeedDemoActivityAsync(IServiceProvider sp, AppDbContext db)
    {
        var demo = await db.Users.FirstAsync(u => u.Email == "demo@toeicpulse.vn");
        if (await db.ExamAttempts.AnyAsync(a => a.UserId == demo.Id)) return;
        var exam = await db.Exams.OrderBy(e => e.Id).FirstOrDefaultAsync();
        if (exam == null) return;

        var attemptSvc = sp.GetRequiredService<AttemptService>();
        var graph = await attemptSvc.ExamGraph().AsNoTracking().FirstAsync(e => e.Id == exam.Id);
        var questions = graph.Parts.SelectMany(p => p.Groups).SelectMany(g => g.Questions).OrderBy(q => q.OrderNo).ToList();

        var attempt = new ExamAttempt
        {
            UserId = demo.Id, ExamId = exam.Id, Mode = "EXAM", StartedAt = DateTime.UtcNow.AddDays(-2).AddMinutes(-45),
            SelectedPartsJson = Json.Ser(graph.Parts.Select(p => p.PartNumber).ToArray())
        };
        db.ExamAttempts.Add(attempt);
        await db.SaveChangesAsync();

        var rnd = new Random(7);
        var idx = 0;
        foreach (var q in questions)
        {
            idx++;
            var opts = Json.De(q.OptionsJson, new List<string>());
            var wrong = idx % 3 == 0;
            var sel = q.CorrectOption;
            if (wrong)
            {
                var correctIdx = q.CorrectOption[0] - 'A';
                sel = ((char)('A' + (correctIdx + 1) % opts.Count)).ToString();
            }
            var baseSec = q.PartNumber switch { 5 => 28, 7 => 70, 6 => 35, _ => 18 };
            db.AttemptAnswers.Add(new AttemptAnswer
            {
                AttemptId = attempt.Id, QuestionId = q.Id, SelectedOption = sel,
                TimeSpentSec = baseSec + rnd.Next(-6, 12), IsFlagged = idx % 11 == 0
            });
        }
        await db.SaveChangesAsync();

        var tracked = await db.ExamAttempts.FirstAsync(a => a.Id == attempt.Id);
        await attemptSvc.FinalizeAsync(tracked, demo);
        tracked.SubmittedAt = DateTime.UtcNow.AddDays(-2);
        // Làm cho lỗi sai tới hạn ôn để Daily Sprint có dữ liệu ngay.
        foreach (var m in await db.MistakeLogs.Where(m => m.UserId == demo.Id).ToListAsync())
            m.NextReviewAt = DateTime.UtcNow.AddHours(-1);
        demo.StreakDays = 4;
        demo.LastStudyDate = DateTime.UtcNow.Date.AddDays(-1);

        var cards = new (string w, string ph, string m, string ctx)[]
        {
            ("invoice", "/ˈɪnvɔɪs/", "hóa đơn", "Please send the invoice to the finance department by Friday."),
            ("shipment", "/ˈʃɪpmənt/", "lô hàng", "The shipment will arrive at the warehouse on Monday."),
            ("reimburse", "/ˌriːɪmˈbɜːrs/", "hoàn tiền, hoàn trả", "The company will reimburse all travel expenses."),
            ("postpone", "/pəʊstˈpəʊn/", "hoãn lại", "The board decided to postpone the meeting until next week."),
            ("candidate", "/ˈkændɪdət/", "ứng viên", "Each candidate must submit a résumé before the interview."),
        };
        foreach (var c in cards)
            db.SrsFlashcards.Add(new SrsFlashcard { UserId = demo.Id, Word = c.w, Phonetic = c.ph, Meaning = c.m, ContextSentence = c.ctx, DueAt = DateTime.UtcNow.AddHours(-2) });
        await db.SaveChangesAsync();
    }
}
