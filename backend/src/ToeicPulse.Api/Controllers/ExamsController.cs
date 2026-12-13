using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using ToeicPulse.Api.Data;
using ToeicPulse.Api.Domain;
using ToeicPulse.Api.Dtos;
using ToeicPulse.Api.Services;

namespace ToeicPulse.Api.Controllers;

[Authorize, Route("api")]
public class ExamsController : ApiBase
{
    private readonly AppDbContext _db;
    public ExamsController(AppDbContext db) => _db = db;

    [HttpGet("exams")]
    public async Task<IActionResult> List()
    {
        var exams = await _db.Exams.AsNoTracking().Where(e => e.Status == "PUBLISHED").OrderBy(e => e.Id).ToListAsync();
        var counts = await _db.Questions.AsNoTracking()
            .Select(q => new { ExamId = q.Group!.Part!.ExamId, q.PartNumber })
            .GroupBy(x => new { x.ExamId, x.PartNumber })
            .Select(g => new { g.Key.ExamId, g.Key.PartNumber, N = g.Count() }).ToListAsync();
        var result = exams.Select(e =>
        {
            var pc = counts.Where(c => c.ExamId == e.Id).OrderBy(c => c.PartNumber).ToDictionary(c => c.PartNumber.ToString(), c => c.N);
            return new ExamListItem(e.Id, e.Code, e.Title, e.Type, pc.Values.Sum(), e.DurationSec, pc);
        });
        return Ok(result);
    }

    [HttpPost("exams/report-question")]
    public async Task<IActionResult> Report(ReportQuestionRequest r)
    {
        if (!await _db.Questions.AnyAsync(q => q.Id == r.QuestionId)) return NotFound();
        _db.QuestionReports.Add(new QuestionReport { UserId = UserId, QuestionId = r.QuestionId, Reason = (r.Reason ?? "").Trim() });
        await _db.SaveChangesAsync();
        return NoContent();
    }
}

[Authorize, Route("api/attempts")]
public class AttemptsController : ApiBase
{
    private readonly AppDbContext _db;
    private readonly AttemptService _svc;
    public AttemptsController(AppDbContext db, AttemptService svc) { _db = db; _svc = svc; }

    [HttpPost("start")]
    public async Task<IActionResult> Start(StartAttemptRequest r)
    {
        var user = await _db.Users.FindAsync(UserId);
        if (user == null) return Unauthorized();
        var exam = await _svc.ExamGraph().FirstOrDefaultAsync(e => e.Id == r.ExamId && e.Status == "PUBLISHED");
        if (exam == null) return NotFound(new { error = "Không tìm thấy đề thi." });
        return Ok(await _svc.StartAsync(user, exam, r.Mode ?? "EXAM", r.Parts));
    }

    [HttpGet("active")]
    public async Task<IActionResult> Active()
    {
        var a = await _db.ExamAttempts.Where(x => x.UserId == UserId && x.Status == "IN_PROGRESS" && x.Mode != "PLACEMENT")
            .OrderByDescending(x => x.StartedAt).FirstOrDefaultAsync();
        if (a == null) return NoContent();
        if (a.ExpiresAt.HasValue && a.ExpiresAt.Value < DateTime.UtcNow)
        {
            var user = await _db.Users.FindAsync(UserId);
            await _svc.FinalizeAsync(a, user!);
            return NoContent();
        }
        return Ok(await _svc.BuildPayloadAsync(a));
    }

    [HttpGet("history")]
    public async Task<IActionResult> History()
    {
        var items = await _db.ExamAttempts.AsNoTracking().Include(a => a.Exam)
            .Where(a => a.UserId == UserId && a.Mode != "PLACEMENT")
            .OrderByDescending(a => a.StartedAt).Take(50).ToListAsync();
        return Ok(items.Select(a => new HistoryItem(a.Id, a.Exam?.Title ?? "", a.Mode, a.Status, a.ListenScore, a.ReadScore,
            ToeicScoreCalculator.Total(a.ListenScore, a.ReadScore), a.SubmittedAt)));
    }

    private async Task<ExamAttempt?> Own(int id) =>
        await _db.ExamAttempts.FirstOrDefaultAsync(a => a.Id == id && a.UserId == UserId && a.Mode != "PLACEMENT");

    [HttpGet("{id:int}")]
    public async Task<IActionResult> Get(int id)
    {
        var a = await Own(id);
        if (a == null) return NotFound();
        if (a.Status == "IN_PROGRESS" && a.ExpiresAt.HasValue && a.ExpiresAt.Value < DateTime.UtcNow)
        {
            var user = await _db.Users.FindAsync(UserId);
            await _svc.FinalizeAsync(a, user!);
        }
        return a.Status == "SUBMITTED" ? Ok(await _svc.BuildReviewAsync(a)) : Ok(await _svc.BuildPayloadAsync(a));
    }

    [HttpPatch("{id:int}/autosave")]
    public async Task<IActionResult> Autosave(int id, AutosaveRequest r)
    {
        var a = await Own(id);
        if (a == null) return NotFound();
        if (a.Status != "IN_PROGRESS") return Conflict(new { error = "Bài thi đã được nộp." });
        await _svc.UpsertAnswersAsync(a, r.Answers);
        var remaining = a.ExpiresAt.HasValue ? Math.Max(0, (int)(a.ExpiresAt.Value - DateTime.UtcNow).TotalSeconds) : 0;
        return Ok(new AutosaveResult(DateTime.UtcNow, remaining));
    }

    [HttpPost("{id:int}/submit")]
    public async Task<IActionResult> Submit(int id, SubmitRequest? r)
    {
        var a = await Own(id);
        if (a == null) return NotFound();
        var user = await _db.Users.FindAsync(UserId);
        if (a.Status == "IN_PROGRESS")
        {
            await _svc.UpsertAnswersAsync(a, r?.Answers);
            await _svc.FinalizeAsync(a, user!);
        }
        return Ok(await _svc.BuildReviewAsync(a));
    }
}
