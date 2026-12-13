using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using ToeicPulse.Api.Data;
using ToeicPulse.Api.Domain;
using ToeicPulse.Api.Dtos;
using ToeicPulse.Api.Services;

namespace ToeicPulse.Api.Controllers;

public class PlacementState
{
    public double Theta { get; set; }
    public int TargetDifficulty { get; set; } = 3;
    public List<int> Plan { get; set; } = new();       // part number cho từng lượt hỏi
    public List<int> Asked { get; set; } = new();
    public int? CurrentQuestionId { get; set; }
}

[Authorize, Route("api/placement")]
public class PlacementController : ApiBase
{
    private readonly AppDbContext _db;
    private readonly SignedMediaService _media;
    private readonly AiSidecarClient _ai;
    private readonly AttemptService _svc;
    private static readonly Random Rnd = new();

    public PlacementController(AppDbContext db, SignedMediaService media, AiSidecarClient ai, AttemptService svc)
    { _db = db; _media = media; _ai = ai; _svc = svc; }

    private async Task<IActionResult?> CheckQuickTestEligibilityAsync()
    {
        var user = await _db.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == UserId);
        if (user == null) return Unauthorized();
        if (user.AuthProvider != "GOOGLE")
            return StatusCode(403, new { code = "google_auth_required", message = "Bạn cần đăng nhập bằng Google để làm bài Test nhanh." });
        if (!user.PhoneVerified || string.IsNullOrWhiteSpace(user.PhoneNumber))
            return StatusCode(403, new { code = "phone_verification_required", message = "Bạn cần thêm và xác thực số điện thoại bằng mã OTP trước khi làm Test nhanh." });
        return null;
    }

    [HttpPost("/api/quick-test/start")]
    public async Task<IActionResult> QuickTestStart()
    {
        var gate = await CheckQuickTestEligibilityAsync();
        if (gate != null) return gate;
        return await Start();
    }

    [HttpPost("/api/quick-test/{attemptId:int}/answer")]
    public async Task<IActionResult> QuickTestAnswer(int attemptId, PlacementAnswerRequest r)
    {
        var gate = await CheckQuickTestEligibilityAsync();
        if (gate != null) return gate;
        return await Answer(attemptId, r);
    }

    [HttpPost("/api/quick-test/{attemptId:int}/complete")]
    public async Task<IActionResult> QuickTestComplete(int attemptId)
    {
        var gate = await CheckQuickTestEligibilityAsync();
        if (gate != null) return gate;
        return await Complete(attemptId);
    }

    private IQueryable<Question> Pool() => _db.Questions.Include(q => q.Group).ThenInclude(g => g!.Part).ThenInclude(p => p!.Exam)
        .Where(q => q.Group!.Part!.Exam!.Status == "PUBLISHED");

    private PlacementQuestion ToPlacementQuestion(Question q)
    {
        var g = q.Group!;
        List<VoiceLine>? voice = null;
        if (Labels.IsListening(q.PartNumber))
            voice = Json.De(g.TranscriptJson, new List<TranscriptLine>()).Select(t => new VoiceLine(t.Speaker, t.Text)).ToList();
        return new PlacementQuestion(q.Id, q.PartNumber, q.Content, Json.De(q.OptionsJson, new List<string>()), g.PassageHtml,
            _media.Url(g.ImageFile), _media.Url(g.AudioFile), voice);
    }

    private async Task<Question?> PickAsync(PlacementState st, int part)
    {
        var candidates = await Pool().Where(q => q.PartNumber == part && !st.Asked.Contains(q.Id)).ToListAsync();
        if (candidates.Count == 0) return null;
        var best = candidates.GroupBy(q => Math.Abs(q.DifficultyLevel - st.TargetDifficulty)).OrderBy(g => g.Key).First().ToList();
        return best[Rnd.Next(best.Count)];
    }

    [HttpPost("start")]
    public async Task<IActionResult> Start()
    {
        var plan = new List<int>();
        for (var p = 1; p <= 7; p++)
        {
            var n = await Pool().CountAsync(q => q.PartNumber == p);
            plan.AddRange(Enumerable.Repeat(p, Math.Min(2, n)));
        }
        if (plan.Count == 0) return BadRequest(new { error = "Chưa có đề thi để chẩn đoán." });

        var st = new PlacementState { Plan = plan };
        var first = await PickAsync(st, plan[0]);
        if (first == null) return BadRequest(new { error = "Không tìm thấy câu hỏi." });
        st.CurrentQuestionId = first.Id;
        st.Asked.Add(first.Id);

        var old = await _db.ExamAttempts.Where(a => a.UserId == UserId && a.Mode == "PLACEMENT" && a.Status == "IN_PROGRESS").ToListAsync();
        _db.ExamAttempts.RemoveRange(old);
        var attempt = new ExamAttempt { UserId = UserId, Mode = "PLACEMENT", PlacementStateJson = Json.Ser(st), ExpiresAt = DateTime.UtcNow.AddMinutes(30) };
        _db.ExamAttempts.Add(attempt);
        await _db.SaveChangesAsync();
        return Ok(new PlacementStartResult(attempt.Id, plan.Count, 0, ToPlacementQuestion(first)));
    }

    [HttpPost("{attemptId:int}/answer")]
    public async Task<IActionResult> Answer(int attemptId, PlacementAnswerRequest r)
    {
        var a = await _db.ExamAttempts.FirstOrDefaultAsync(x => x.Id == attemptId && x.UserId == UserId && x.Mode == "PLACEMENT");
        if (a == null) return NotFound();
        if (a.Status != "IN_PROGRESS") return Conflict(new { error = "Bài test đầu vào đã hoàn tất." });
        var st = Json.De(a.PlacementStateJson, new PlacementState());
        if (st.CurrentQuestionId != r.QuestionId) return BadRequest(new { error = "Câu hỏi không khớp với câu hiện tại." });

        var q = await Pool().FirstAsync(x => x.Id == r.QuestionId);
        var sel = string.IsNullOrWhiteSpace(r.SelectedOption) ? null : r.SelectedOption.Trim().ToUpperInvariant();
        var correct = sel != null && sel == q.CorrectOption;
        _db.AttemptAnswers.Add(new AttemptAnswer { AttemptId = a.Id, QuestionId = q.Id, SelectedOption = sel, IsCorrect = correct, TimeSpentSec = Math.Max(0, r.TimeSpentSec) });

        var answered = st.Asked.Count;
        var (theta, next) = await _ai.NextStepAsync(st.Theta, q.DifficultyLevel, correct, answered, st.Plan.Count);
        st.Theta = theta;
        st.TargetDifficulty = next;

        PlacementQuestion? nextQ = null;
        var done = answered >= st.Plan.Count;
        if (!done)
        {
            var nq = await PickAsync(st, st.Plan[answered]);
            if (nq == null) done = true;
            else { st.CurrentQuestionId = nq.Id; st.Asked.Add(nq.Id); nextQ = ToPlacementQuestion(nq); }
        }
        if (done) st.CurrentQuestionId = null;
        a.PlacementStateJson = Json.Ser(st);
        await _db.SaveChangesAsync();
        return Ok(new PlacementAnswerResult(correct, answered, st.Plan.Count, done, nextQ));
    }

    [HttpPost("{attemptId:int}/complete")]
    public async Task<IActionResult> Complete(int attemptId)
    {
        var a = await _db.ExamAttempts.FirstOrDefaultAsync(x => x.Id == attemptId && x.UserId == UserId && x.Mode == "PLACEMENT");
        if (a == null) return NotFound();
        if (a.Status == "SUBMITTED" && !string.IsNullOrEmpty(a.PlacementResultJson))
            return Ok(Json.De<PlacementResult?>(a.PlacementResultJson, null));

        var user = (await _db.Users.FindAsync(UserId))!;
        var answers = await _db.AttemptAnswers.Where(x => x.AttemptId == a.Id).ToListAsync();
        var qids = answers.Select(x => x.QuestionId).ToList();
        var questions = await _db.Questions.Where(x => qids.Contains(x.Id)).ToListAsync();
        var samples = answers.Select(x =>
        {
            var q = questions.First(z => z.Id == x.QuestionId);
            return new PlacementAnswerSample(q.PartNumber, q.DifficultyLevel, x.IsCorrect, x.TimeSpentSec);
        }).ToList();

        var result = await _ai.DiagnoseAsync(samples, user.TargetScore);
        a.PlacementResultJson = Json.Ser(result);
        a.Status = "SUBMITTED";
        a.SubmittedAt = DateTime.UtcNow;
        a.ListenScore = result.EstimatedListening;
        a.ReadScore = result.EstimatedReading;
        user.HasCompletedPlacement = true;
        await _svc.LogMistakesAsync(user.Id, questions, answers.ToDictionary(x => x.QuestionId));
        AttemptService.UpdateStreak(user);
        await _db.SaveChangesAsync();
        return Ok(result);
    }
}
