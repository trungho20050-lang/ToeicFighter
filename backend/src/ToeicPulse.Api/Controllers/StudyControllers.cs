using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.StaticFiles;
using Microsoft.EntityFrameworkCore;
using ToeicPulse.Api.Data;
using ToeicPulse.Api.Domain;
using ToeicPulse.Api.Dtos;
using ToeicPulse.Api.Services;

namespace ToeicPulse.Api.Controllers;

[Authorize, Route("api/flashcards")]
public class FlashcardsController : ApiBase
{
    private readonly AppDbContext _db;
    private readonly AiSidecarClient _ai;
    public const int FreeLimit = 100;
    public FlashcardsController(AppDbContext db, AiSidecarClient ai) { _db = db; _ai = ai; }

    public static FlashcardDto ToDto(SrsFlashcard c) =>
        new(c.Id, c.Word, c.Phonetic, c.Meaning, c.ContextSentence, c.AudioClipUrl, c.IntervalDays, c.EaseFactor, c.Repetitions, c.DueAt);

    [HttpGet]
    public async Task<IActionResult> List([FromQuery] bool? due)
    {
        var q = _db.SrsFlashcards.AsNoTracking().Where(c => c.UserId == UserId);
        if (due == true) q = q.Where(c => c.DueAt <= DateTime.UtcNow);
        var items = await q.OrderBy(c => c.DueAt).Take(500).ToListAsync();
        return Ok(items.Select(ToDto));
    }

    [HttpGet("stats")]
    public async Task<IActionResult> Stats()
    {
        var user = await _db.Users.AsNoTracking().FirstAsync(u => u.Id == UserId);
        var total = await _db.SrsFlashcards.CountAsync(c => c.UserId == UserId);
        var due = await _db.SrsFlashcards.CountAsync(c => c.UserId == UserId && c.DueAt <= DateTime.UtcNow);
        return Ok(new FlashcardStats(total, due, user.Tier == "PRO" ? null : FreeLimit));
    }

    [HttpGet("lookup")]
    public async Task<IActionResult> Lookup([FromQuery] string word, [FromQuery] string? context) =>
        string.IsNullOrWhiteSpace(word) ? BadRequest() : Ok(await _ai.LookupAsync(word.Trim(), context));

    [HttpPost]
    public async Task<IActionResult> Create(CreateFlashcardRequest r)
    {
        if (string.IsNullOrWhiteSpace(r.Word) || string.IsNullOrWhiteSpace(r.Meaning))
            return BadRequest(new { error = "Cần có từ và nghĩa." });
        var user = await _db.Users.AsNoTracking().FirstAsync(u => u.Id == UserId);
        if (user.Tier != "PRO" && await _db.SrsFlashcards.CountAsync(c => c.UserId == UserId) >= FreeLimit)
            return StatusCode(403, new { error = "FREE_LIMIT" });
        var card = new SrsFlashcard
        {
            UserId = UserId, Word = r.Word.Trim(), Phonetic = r.Phonetic ?? "", Meaning = r.Meaning.Trim(),
            ContextSentence = r.ContextSentence ?? "", AudioClipUrl = r.AudioClipUrl ?? "", DueAt = DateTime.UtcNow
        };
        _db.SrsFlashcards.Add(card);
        await _db.SaveChangesAsync();
        return Ok(ToDto(card));
    }

    [HttpPost("{id:int}/review")]
    public async Task<IActionResult> Review(int id, ReviewFlashcardRequest r)
    {
        var c = await _db.SrsFlashcards.FirstOrDefaultAsync(x => x.Id == id && x.UserId == UserId);
        if (c == null) return NotFound();
        var res = Sm2Algorithm.Apply(r.Quality, c.Repetitions, c.IntervalDays, c.EaseFactor);
        c.Repetitions = res.Repetitions;
        c.IntervalDays = res.IntervalDays;
        c.EaseFactor = res.EaseFactor;
        c.DueAt = DateTime.UtcNow.AddDays(res.IntervalDays);
        await _db.SaveChangesAsync();
        return Ok(ToDto(c));
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id)
    {
        var c = await _db.SrsFlashcards.FirstOrDefaultAsync(x => x.Id == id && x.UserId == UserId);
        if (c == null) return NotFound();
        _db.SrsFlashcards.Remove(c);
        await _db.SaveChangesAsync();
        return NoContent();
    }
}

[Authorize, Route("api/daily-sprint")]
public class DailySprintController : ApiBase
{
    private readonly AppDbContext _db;
    private readonly SignedMediaService _media;
    public DailySprintController(AppDbContext db, SignedMediaService media) { _db = db; _media = media; }

    [HttpGet]
    public async Task<IActionResult> Get()
    {
        var user = await _db.Users.AsNoTracking().FirstAsync(u => u.Id == UserId);
        var now = DateTime.UtcNow;
        var cards = await _db.SrsFlashcards.AsNoTracking().Where(c => c.UserId == UserId && c.DueAt <= now).OrderBy(c => c.DueAt).Take(5).ToListAsync();
        var dueLogs = await _db.MistakeLogs.AsNoTracking().Where(m => m.UserId == UserId && m.NextReviewAt <= now && m.MasteryLevel < 5)
            .OrderBy(m => m.NextReviewAt).Take(5).ToListAsync();
        var mistakes = await AiMistakesController.BuildItemsAsync(_db, _media, dueLogs);

        // Drills theo điểm yếu: 2 Part có độ chính xác thấp nhất (có dữ liệu).
        var radar = await AnalyticsController.RadarAsync(_db, UserId);
        var weakParts = radar.Where(r => r.Total > 0).OrderBy(r => r.Score).Take(2).Select(r => r.Part).ToList();
        if (weakParts.Count == 0) weakParts = new List<int> { 5, 2 };
        var excluded = dueLogs.Select(m => m.QuestionId).ToList();
        var pool = await _db.Questions.Include(q => q.Group).AsNoTracking()
            .Where(q => weakParts.Contains(q.PartNumber) && !excluded.Contains(q.Id)).ToListAsync();
        var rnd = new Random(DateTime.UtcNow.DayOfYear * 31 + UserId);
        var drills = pool.OrderBy(_ => rnd.Next()).Take(6).Select(q => new DrillItem(q.Id, q.PartNumber, q.Content,
            Json.De(q.OptionsJson, new List<string>()), q.Group!.PassageHtml, _media.Url(q.Group.ImageFile), _media.Url(q.Group.AudioFile))).ToList();

        var minutes = Math.Max(5, (int)Math.Ceiling(cards.Count * 0.5 + mistakes.Count * 1.5 + drills.Count * 1.0));
        return Ok(new DailySprintPayload(now.ToString("yyyy-MM-dd"), user.LastSprintDate?.Date == now.Date, Math.Min(minutes, 15),
            cards.Select(FlashcardsController.ToDto).ToList(), mistakes, drills));
    }

    [HttpPost("drill-check")]
    public async Task<IActionResult> DrillCheck(DrillCheckRequest r)
    {
        var q = await _db.Questions.AsNoTracking().FirstOrDefaultAsync(x => x.Id == r.QuestionId);
        if (q == null) return NotFound();
        var ok = (r.SelectedOption ?? "").Trim().ToUpperInvariant() == q.CorrectOption;
        return Ok(new DrillCheckResult(ok, q.CorrectOption, q.ExplanationBase));
    }

    [HttpPost("complete")]
    public async Task<IActionResult> Complete(SprintCompleteRequest r)
    {
        var user = await _db.Users.FirstAsync(u => u.Id == UserId);
        user.LastSprintDate = DateTime.UtcNow.Date;
        AttemptService.UpdateStreak(user);
        await _db.SaveChangesAsync();
        return Ok(new SprintCompleteResult(user.StreakDays, true));
    }
}

[Authorize(Roles = "ADMIN"), Route("api/admin/exams")]
public class AdminExamsController : ApiBase
{
    private readonly AppDbContext _db;
    private readonly ExamImporterService _importer;
    public AdminExamsController(AppDbContext db, ExamImporterService importer) { _db = db; _importer = importer; }

    [HttpGet]
    public async Task<IActionResult> List()
    {
        var exams = await _db.Exams.AsNoTracking().OrderBy(e => e.Id).ToListAsync();
        var counts = await _db.Questions.AsNoTracking().GroupBy(q => q.Group!.Part!.ExamId).Select(g => new { Id = g.Key, N = g.Count() }).ToListAsync();
        return Ok(exams.Select(e => new AdminExamItem(e.Id, e.Code, e.Title, e.Type, e.Status, counts.FirstOrDefault(c => c.Id == e.Id)?.N ?? 0, e.CreatedAt)));
    }

    [HttpPost("import")]
    public async Task<IActionResult> Import([FromBody] ExamJson exam)
    {
        var errors = ExamImporterService.Validate(exam);
        if (errors.Count > 0) return BadRequest(new { errors });
        if (await _importer.ExistsAsync(exam.Code.Trim())) return BadRequest(new { errors = new[] { $"Mã đề '{exam.Code}' đã tồn tại." } });
        var e = await _importer.ImportAsync(exam);
        var n = exam.Parts.SelectMany(p => p.Groups).Sum(g => g.Questions.Count);
        return Ok(new ImportResult(e.Id, e.Code, n));
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id)
    {
        var e = await _db.Exams.FindAsync(id);
        if (e == null) return NotFound();
        _db.Exams.Remove(e);
        await _db.SaveChangesAsync();
        return NoContent();
    }
}

[AllowAnonymous, Route("api/media")]
public class MediaController : ControllerBase
{
    private readonly SignedMediaService _media;
    private readonly IWebHostEnvironment _env;
    private static readonly FileExtensionContentTypeProvider Types = BuildTypes();
    public MediaController(SignedMediaService media, IWebHostEnvironment env) { _media = media; _env = env; }

    private static FileExtensionContentTypeProvider BuildTypes()
    {
        var p = new FileExtensionContentTypeProvider();
        p.Mappings[".wav"] = "audio/wav";
        p.Mappings[".svg"] = "image/svg+xml";
        return p;
    }

    [HttpGet("{**path}")]
    public IActionResult Get(string path, [FromQuery] long expires, [FromQuery] string? sig)
    {
        if (!_media.Validate(path, expires, sig)) return Unauthorized(new { error = "Liên kết media không hợp lệ hoặc đã hết hạn." });
        var root = Path.GetFullPath(Path.Combine(_env.ContentRootPath, "Media"));
        var full = Path.GetFullPath(Path.Combine(root, path));
        if (!full.StartsWith(root, StringComparison.OrdinalIgnoreCase) || !System.IO.File.Exists(full)) return NotFound();
        Types.TryGetContentType(full, out var ct);
        return PhysicalFile(full, ct ?? "application/octet-stream", enableRangeProcessing: true);
    }
}
