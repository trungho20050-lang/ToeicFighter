using Microsoft.EntityFrameworkCore;
using ToeicPulse.Api.Data;
using ToeicPulse.Api.Domain;
using ToeicPulse.Api.Dtos;

namespace ToeicPulse.Api.Services;

public class AttemptService
{
    private readonly AppDbContext _db;
    private readonly SignedMediaService _media;
    private readonly ExplanationService _expl;

    public AttemptService(AppDbContext db, SignedMediaService media, ExplanationService expl)
    {
        _db = db; _media = media; _expl = expl;
    }

    public static UserDto ToDto(User u) => new(u.Id, u.Email, u.FullName, u.Role, u.Tier, u.TargetScore, u.ExamDate, u.StreakDays, u.HasCompletedPlacement, u.AuthProvider, u.PhoneNumber, u.PhoneVerified);

    public IQueryable<Exam> ExamGraph() =>
        _db.Exams.Include(e => e.Parts.OrderBy(p => p.PartNumber)).ThenInclude(p => p.Groups.OrderBy(g => g.OrderNo)).ThenInclude(g => g.Questions.OrderBy(q => q.OrderNo));

    public static int[] SelectedParts(ExamAttempt a) => Json.De(a.SelectedPartsJson, Array.Empty<int>());

    // ---------------- Start ----------------
    public async Task<AttemptPayload> StartAsync(User user, Exam exam, string mode, int[]? parts)
    {
        mode = mode.ToUpperInvariant() == "PRACTICE" ? "PRACTICE" : "EXAM";
        var selected = (parts is { Length: > 0 } ? parts : Enumerable.Range(1, 7).ToArray()).Where(p => p is >= 1 and <= 7).Distinct().OrderBy(p => p).ToArray();
        if (mode == "EXAM") selected = exam.Parts.Select(p => p.PartNumber).OrderBy(p => p).ToArray();

        // Chỉ cho phép 1 lượt đang làm: tự nộp lượt cũ đã hết hạn.
        var old = await _db.ExamAttempts.Where(a => a.UserId == user.Id && a.Status == "IN_PROGRESS" && a.Mode != "PLACEMENT").ToListAsync();
        foreach (var o in old) { o.Status = "SUBMITTED"; o.SubmittedAt = DateTime.UtcNow; }

        var attempt = new ExamAttempt
        {
            UserId = user.Id, ExamId = exam.Id, Mode = mode, SelectedPartsJson = Json.Ser(selected),
            StartedAt = DateTime.UtcNow,
            ExpiresAt = mode == "EXAM" ? DateTime.UtcNow.AddSeconds(exam.DurationSec) : null
        };
        _db.ExamAttempts.Add(attempt);
        await _db.SaveChangesAsync();
        return await BuildPayloadAsync(attempt);
    }

    // ---------------- In-progress payload (no correctOption) ----------------
    public async Task<AttemptPayload> BuildPayloadAsync(ExamAttempt attempt)
    {
        var exam = await ExamGraph().AsNoTracking().FirstAsync(e => e.Id == attempt.ExamId);
        var selected = SelectedParts(attempt);
        var parts = exam.Parts.Where(p => selected.Contains(p.PartNumber)).Select(p => new PayloadPart(p.PartNumber, p.Instruction,
            p.Groups.Select(g => new PayloadGroup(g.Id, g.PassageHtml, _media.Url(g.ImageFile is null ? null : g.ImageFile), _media.Url(g.AudioFile), g.Accent,
                g.Questions.Select(q => new PayloadQuestion(q.Id, q.OrderNo, q.PartNumber, q.Content, Json.De(q.OptionsJson, new List<string>()))).ToList())).ToList())).ToList();
        var answers = await _db.AttemptAnswers.Where(a => a.AttemptId == attempt.Id).AsNoTracking()
            .Select(a => new AnswerDto(a.QuestionId, a.SelectedOption, a.TimeSpentSec, a.IsFlagged)).ToListAsync();
        var remaining = attempt.ExpiresAt.HasValue ? Math.Max(0, (int)(attempt.ExpiresAt.Value - DateTime.UtcNow).TotalSeconds) : 0;
        var duration = attempt.ExpiresAt.HasValue ? (int)(attempt.ExpiresAt.Value - attempt.StartedAt).TotalSeconds : 0;
        return new AttemptPayload(attempt.Id, exam.Id, exam.Title, attempt.Mode, attempt.Status, attempt.StartedAt, attempt.ExpiresAt, remaining, duration, parts, answers);
    }

    // ---------------- Autosave ----------------
    public async Task UpsertAnswersAsync(ExamAttempt attempt, IEnumerable<AnswerInput>? inputs)
    {
        if (inputs == null) return;
        var list = inputs.GroupBy(i => i.QuestionId).Select(g => g.Last()).ToList();
        if (list.Count == 0) return;
        var ids = list.Select(i => i.QuestionId).ToList();
        var valid = await _db.Questions.Where(q => ids.Contains(q.Id)).Select(q => q.Id).ToListAsync();
        var existing = await _db.AttemptAnswers.Where(a => a.AttemptId == attempt.Id && ids.Contains(a.QuestionId)).ToDictionaryAsync(a => a.QuestionId);
        foreach (var i in list.Where(i => valid.Contains(i.QuestionId)))
        {
            if (!existing.TryGetValue(i.QuestionId, out var row))
            {
                row = new AttemptAnswer { AttemptId = attempt.Id, QuestionId = i.QuestionId };
                _db.AttemptAnswers.Add(row);
            }
            row.SelectedOption = string.IsNullOrWhiteSpace(i.SelectedOption) ? null : i.SelectedOption.Trim().ToUpperInvariant();
            row.TimeSpentSec = Math.Max(0, i.TimeSpentSec);
            row.IsFlagged = i.IsFlagged;
        }
        await _db.SaveChangesAsync();
    }

    // ---------------- Finalize ----------------
    public async Task<ExamAttempt> FinalizeAsync(ExamAttempt attempt, User user)
    {
        if (attempt.Status == "SUBMITTED") return attempt;
        var exam = await ExamGraph().AsNoTracking().FirstAsync(e => e.Id == attempt.ExamId);
        var selected = SelectedParts(attempt);
        var questions = exam.Parts.Where(p => selected.Contains(p.PartNumber)).SelectMany(p => p.Groups).SelectMany(g => g.Questions).ToList();
        var answers = await _db.AttemptAnswers.Where(a => a.AttemptId == attempt.Id).ToDictionaryAsync(a => a.QuestionId);

        // Câu chưa trả lời vẫn tạo bản ghi để thống kê đầy đủ.
        foreach (var q in questions)
        {
            if (!answers.TryGetValue(q.Id, out var a))
            {
                a = new AttemptAnswer { AttemptId = attempt.Id, QuestionId = q.Id };
                _db.AttemptAnswers.Add(a);
                answers[q.Id] = a;
            }
            a.IsCorrect = a.SelectedOption != null && a.SelectedOption == q.CorrectOption;
        }

        int lc = 0, lt = 0, rc = 0, rt = 0;
        foreach (var q in questions)
        {
            var ok = answers[q.Id].IsCorrect;
            if (Labels.IsListening(q.PartNumber)) { lt++; if (ok) lc++; } else { rt++; if (ok) rc++; }
        }
        if (attempt.Mode == "EXAM")
        {
            attempt.ListenScore = ToeicScoreCalculator.Listening(lc, lt);
            attempt.ReadScore = ToeicScoreCalculator.Reading(rc, rt);
        }
        attempt.Status = "SUBMITTED";
        attempt.SubmittedAt = DateTime.UtcNow;

        await LogMistakesAsync(user.Id, questions, answers);
        UpdateStreak(user);
        await _db.SaveChangesAsync();
        return attempt;
    }

    public async Task LogMistakesAsync(int userId, IEnumerable<Question> questions, Dictionary<int, AttemptAnswer> answers)
    {
        var qids = questions.Select(q => q.Id).ToList();
        var logs = await _db.MistakeLogs.Where(m => m.UserId == userId && qids.Contains(m.QuestionId)).ToDictionaryAsync(m => m.QuestionId);
        foreach (var q in questions)
        {
            if (!answers.TryGetValue(q.Id, out var a)) continue;
            if (a.IsCorrect) continue; // câu bỏ trống cũng được ghi nhận là lỗi
            var trap = Json.De(q.TrapTagsJson, new List<string>()).FirstOrDefault() ?? (string.IsNullOrEmpty(q.SkillTag) ? "GENERAL" : q.SkillTag);
            if (logs.TryGetValue(q.Id, out var m))
            {
                m.ChosenOption = a.SelectedOption ?? "";
                m.MasteryLevel = 0;
                m.NextReviewAt = DateTime.UtcNow.AddDays(3);
            }
            else
            {
                _db.MistakeLogs.Add(new MistakeLog
                {
                    UserId = userId, QuestionId = q.Id, ChosenOption = a.SelectedOption ?? "", TrapType = trap,
                    MasteryLevel = 0, NextReviewAt = DateTime.UtcNow.AddDays(3)
                });
            }
        }
    }

    public static void UpdateStreak(User user)
    {
        var today = DateTime.UtcNow.Date;
        if (user.LastStudyDate?.Date == today) return;
        user.StreakDays = user.LastStudyDate?.Date == today.AddDays(-1) ? user.StreakDays + 1 : 1;
        user.LastStudyDate = today;
    }

    // ---------------- Review payload ----------------
    public async Task<ReviewPayload> BuildReviewAsync(ExamAttempt attempt)
    {
        var exam = await ExamGraph().AsNoTracking().FirstAsync(e => e.Id == attempt.ExamId);
        var selected = SelectedParts(attempt);
        var answers = await _db.AttemptAnswers.Where(a => a.AttemptId == attempt.Id).AsNoTracking().ToDictionaryAsync(a => a.QuestionId);
        var wrongKeys = answers.Values.Where(a => !a.IsCorrect && a.SelectedOption != null).Select(a => a.QuestionId).ToList();
        var caches = await _db.AiExplanationCaches.Where(c => wrongKeys.Contains(c.QuestionId)).AsNoTracking().ToListAsync();

        AiExplanation? FindAi(int qid, string? opt) =>
            opt == null ? null : caches.Where(c => c.QuestionId == qid && c.ChosenWrongOption == opt)
                .Select(c => Json.De<AiExplanation?>(c.ExplanationJson, null)).FirstOrDefault();

        int lc = 0, lt = 0, rc = 0, rt = 0;
        var partStats = new List<PartStat>();
        var parts = new List<ReviewPart>();
        foreach (var p in exam.Parts.Where(p => selected.Contains(p.PartNumber)))
        {
            int pc = 0, pt = 0, secSum = 0, secN = 0;
            var groups = new List<ReviewGroup>();
            foreach (var g in p.Groups)
            {
                var qs = new List<ReviewQuestion>();
                foreach (var q in g.Questions)
                {
                    answers.TryGetValue(q.Id, out var a);
                    var ok = a?.IsCorrect ?? false;
                    pt++; if (ok) pc++;
                    if (Labels.IsListening(q.PartNumber)) { lt++; if (ok) lc++; } else { rt++; if (ok) rc++; }
                    if (a != null && a.TimeSpentSec > 0) { secSum += a.TimeSpentSec; secN++; }
                    qs.Add(new ReviewQuestion(q.Id, q.OrderNo, q.PartNumber, q.Content, Json.De(q.OptionsJson, new List<string>()), q.CorrectOption,
                        a?.SelectedOption, ok, a?.TimeSpentSec ?? 0, a?.IsFlagged ?? false, q.TranslationVi, q.ExplanationBase, q.SkillTag,
                        Json.De(q.TrapTagsJson, new List<string>()), ok ? null : FindAi(q.Id, a?.SelectedOption)));
                }
                groups.Add(new ReviewGroup(g.Id, g.PassageHtml, _media.Url(g.ImageFile), _media.Url(g.AudioFile), g.Accent,
                    Json.De(g.TranscriptJson, new List<TranscriptLine>()), qs));
            }
            partStats.Add(new PartStat(p.PartNumber, pc, pt, secN == 0 ? 0 : Math.Round((double)secSum / secN, 1)));
            parts.Add(new ReviewPart(p.PartNumber, p.Instruction, groups));
        }
        return new ReviewPayload(attempt.Id, exam.Title, attempt.Mode, attempt.Status, attempt.SubmittedAt, attempt.ListenScore, attempt.ReadScore,
            ToeicScoreCalculator.Total(attempt.ListenScore, attempt.ReadScore), lc + rc, lt + rt, lc, lt, rc, rt, partStats, parts);
    }
}
