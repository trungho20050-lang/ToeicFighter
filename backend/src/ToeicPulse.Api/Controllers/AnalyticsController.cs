using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.StaticFiles;
using Microsoft.EntityFrameworkCore;
using ToeicPulse.Api.Data;
using ToeicPulse.Api.Domain;
using ToeicPulse.Api.Dtos;
using ToeicPulse.Api.Services;

namespace ToeicPulse.Api.Controllers;

[Authorize, Route("api/analytics")]
public class AnalyticsController : ApiBase
{
    private readonly AppDbContext _db;
    public AnalyticsController(AppDbContext db) => _db = db;

    public static async Task<List<RadarDetail>> RadarAsync(AppDbContext db, int userId)
    {
        var rows = await db.AttemptAnswers.AsNoTracking()
            .Where(a => a.Attempt!.UserId == userId && a.Attempt.Status == "SUBMITTED" && (a.SelectedOption != null || a.Attempt.Mode != "PLACEMENT"))
            .Join(db.Questions, a => a.QuestionId, q => q.Id, (a, q) => new { q.PartNumber, a.IsCorrect })
            .ToListAsync();
        return Enumerable.Range(1, 7).Select(p =>
        {
            var xs = rows.Where(r => r.PartNumber == p).ToList();
            var c = xs.Count(x => x.IsCorrect);
            return new RadarDetail(p, Labels.Part(p), xs.Count == 0 ? 0 : Math.Round(100.0 * c / xs.Count, 1), c, xs.Count);
        }).ToList();
    }

    public static List<Weakness> Weaknesses(List<RadarDetail> radar) =>
        radar.Where(r => r.Total > 0).OrderBy(r => r.Score).Take(3)
            .Select(r => new Weakness(r.Part, r.Label, $"Chỉ đúng {r.Correct}/{r.Total} câu ({r.Score:0}%) ở Part {r.Part}.")).ToList();

    [HttpGet("radar-7parts")]
    public async Task<IActionResult> Radar() => Ok(await RadarAsync(_db, UserId));

    [HttpGet("dashboard")]
    public async Task<IActionResult> Dashboard()
    {
        var user = await _db.Users.AsNoTracking().FirstAsync(u => u.Id == UserId);
        var attempts = await _db.ExamAttempts.AsNoTracking()
            .Where(a => a.UserId == UserId && a.Status == "SUBMITTED" && a.ListenScore != null && a.ReadScore != null)
            .OrderBy(a => a.SubmittedAt).ToListAsync();
        var history = attempts.TakeLast(20).Select(a => new ScorePoint((a.SubmittedAt ?? a.StartedAt).ToString("yyyy-MM-dd"),
            ToeicScoreCalculator.Total(a.ListenScore, a.ReadScore), a.ListenScore, a.ReadScore)).ToList();
        var latest = history.LastOrDefault()?.Total;
        var active = await _db.ExamAttempts.AsNoTracking()
            .Where(a => a.UserId == UserId && a.Status == "IN_PROGRESS" && a.Mode != "PLACEMENT" && (a.ExpiresAt == null || a.ExpiresAt > DateTime.UtcNow))
            .OrderByDescending(a => a.StartedAt).Select(a => (int?)a.Id).FirstOrDefaultAsync();
        var now = DateTime.UtcNow;
        var radar = await RadarAsync(_db, UserId);
        int? days = user.ExamDate.HasValue ? Math.Max(0, (int)(user.ExamDate.Value.Date - now.Date).TotalDays) : null;
        return Ok(new DashboardPayload(AttemptService.ToDto(user), latest, user.TargetScore, days, user.StreakDays, active,
            await _db.SrsFlashcards.CountAsync(c => c.UserId == UserId && c.DueAt <= now),
            await _db.MistakeLogs.CountAsync(m => m.UserId == UserId && m.NextReviewAt <= now && m.MasteryLevel < 5),
            user.LastSprintDate?.Date == now.Date,
            radar.Select(r => new RadarPoint(r.Part, r.Label, r.Score)).ToList(), Weaknesses(radar), history));
    }

    [HttpGet("pace")]
    public async Task<IActionResult> Pace()
    {
        var rows = await _db.AttemptAnswers.AsNoTracking()
            .Where(a => a.Attempt!.UserId == UserId && a.Attempt.Status == "SUBMITTED" && a.TimeSpentSec > 0)
            .Join(_db.Questions, a => a.QuestionId, q => q.Id, (a, q) => new { q.Id, q.PartNumber, q.Content, a.TimeSpentSec })
            .ToListAsync();
        var parts = Enumerable.Range(1, 7).Select(p =>
        {
            var xs = rows.Where(r => r.PartNumber == p).ToList();
            var bench = Labels.PaceBenchmarkSec[p];
            if (xs.Count == 0) return new PaceRow(p, 0, bench, "NO_DATA", null);
            var avg = Math.Round(xs.Average(x => x.TimeSpentSec), 1);
            var slow = avg > bench;
            var warn = slow ? $"Part {p}: trung bình {avg:0}s/câu, vượt mức khuyến nghị {bench}s — cần tăng tốc." : null;
            return new PaceRow(p, avg, bench, slow ? "SLOW" : "OK", warn);
        }).ToList();
        var slowest = rows.OrderByDescending(r => r.TimeSpentSec).Take(5)
            .Select(r => new SlowQuestion(r.Id, r.PartNumber, r.TimeSpentSec, r.Content)).ToList();
        var traps = (await _db.MistakeLogs.AsNoTracking().Where(m => m.UserId == UserId).GroupBy(m => m.TrapType)
            .Select(g => new { g.Key, N = g.Count() }).ToListAsync())
            .OrderByDescending(x => x.N).Select(x => new TrapFreq(x.Key, Labels.Trap(x.Key), x.N)).ToList();
        return Ok(new PacePayload(parts, slowest, traps));
    }
}

[Authorize, Route("api")]
public class AiMistakesController : ApiBase
{
    private readonly AppDbContext _db;
    private readonly ExplanationService _expl;
    private readonly SignedMediaService _media;
    public AiMistakesController(AppDbContext db, ExplanationService expl, SignedMediaService media) { _db = db; _expl = expl; _media = media; }

    [HttpPost("ai/explain-mistake")]
    public async Task<IActionResult> Explain(ExplainMistakeRequest r)
    {
        var res = await _expl.ExplainAsync(r.QuestionId, r.ChosenOption);
        return res == null ? NotFound() : Ok(res);
    }

    public static int[] ReviewIntervalsDays = { 1, 3, 7, 14, 30, 60 };

    public static async Task<List<MistakeItem>> BuildItemsAsync(AppDbContext db, SignedMediaService media, List<MistakeLog> logs)
    {
        if (logs.Count == 0) return new();
        var qids = logs.Select(l => l.QuestionId).ToList();
        var questions = await db.Questions.Include(q => q.Group).AsNoTracking().Where(q => qids.Contains(q.Id)).ToDictionaryAsync(q => q.Id);
        var caches = await db.AiExplanationCaches.AsNoTracking().Where(c => qids.Contains(c.QuestionId)).ToListAsync();
        var now = DateTime.UtcNow;
        var items = new List<MistakeItem>();
        foreach (var l in logs)
        {
            if (!questions.TryGetValue(l.QuestionId, out var q)) continue;
            var g = q.Group!;
            var ai = caches.Where(c => c.QuestionId == l.QuestionId && c.ChosenWrongOption == l.ChosenOption)
                .Select(c => Json.De<AiExplanation?>(c.ExplanationJson, null)).FirstOrDefault();
            items.Add(new MistakeItem(l.Id, l.QuestionId, q.PartNumber, l.TrapType, Labels.Trap(l.TrapType), l.MasteryLevel, l.NextReviewAt,
                l.NextReviewAt <= now && l.MasteryLevel < 5,
                new MistakeQuestion(q.Content, Json.De(q.OptionsJson, new List<string>()), g.PassageHtml, media.Url(g.ImageFile), media.Url(g.AudioFile)),
                l.ChosenOption, ai));
        }
        return items;
    }

    [HttpGet("mistakes/review-queue")]
    public async Task<IActionResult> Queue([FromQuery] string? filter, [FromQuery] int? part, [FromQuery] string? trapType)
    {
        var now = DateTime.UtcNow;
        var q = _db.MistakeLogs.AsNoTracking().Where(m => m.UserId == UserId);
        filter = (filter ?? "due").ToLowerInvariant();
        if (filter == "due") q = q.Where(m => m.NextReviewAt <= now && m.MasteryLevel < 5);
        else if (filter == "mastered") q = q.Where(m => m.MasteryLevel >= 5);
        if (part.HasValue) q = q.Where(m => m.Question!.PartNumber == part.Value);
        if (!string.IsNullOrWhiteSpace(trapType)) q = q.Where(m => m.TrapType == trapType);
        var logs = await q.OrderBy(m => m.NextReviewAt).Take(100).ToListAsync();
        return Ok(await BuildItemsAsync(_db, _media, logs));
    }

    [HttpPost("mistakes/{id:int}/practice-check")]
    public async Task<IActionResult> PracticeCheck(int id, PracticeCheckRequest r)
    {
        var m = await _db.MistakeLogs.Include(x => x.Question).FirstOrDefaultAsync(x => x.Id == id && x.UserId == UserId);
        if (m == null) return NotFound();
        var correct = (r.SelectedOption ?? "").Trim().ToUpperInvariant() == m.Question!.CorrectOption;
        m.MasteryLevel = correct ? Math.Min(5, m.MasteryLevel + 1) : 0;
        m.NextReviewAt = DateTime.UtcNow.AddDays(ReviewIntervalsDays[Math.Clamp(m.MasteryLevel, 0, ReviewIntervalsDays.Length - 1)]);
        if (!correct) m.ChosenOption = (r.SelectedOption ?? "").Trim().ToUpperInvariant();
        await _db.SaveChangesAsync();
        return Ok(new PracticeCheckResult(correct, m.Question.CorrectOption, m.MasteryLevel, m.NextReviewAt));
    }
}
