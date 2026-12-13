using Microsoft.EntityFrameworkCore;
using ToeicPulse.Api.Data;
using ToeicPulse.Api.Domain;
using ToeicPulse.Api.Dtos;

namespace ToeicPulse.Api.Services;

public class ExamImporterService
{
    private readonly AppDbContext _db;
    public ExamImporterService(AppDbContext db) => _db = db;

    public static List<string> Validate(ExamJson e)
    {
        var errors = new List<string>();
        if (string.IsNullOrWhiteSpace(e.Code)) errors.Add("Thiếu 'code'.");
        if (string.IsNullOrWhiteSpace(e.Title)) errors.Add("Thiếu 'title'.");
        if (e.Parts.Count == 0) errors.Add("Đề thi phải có ít nhất 1 part.");
        var orderNos = new HashSet<int>();
        foreach (var p in e.Parts)
        {
            if (p.PartNumber is < 1 or > 7) errors.Add($"partNumber {p.PartNumber} không hợp lệ (1–7).");
            foreach (var g in p.Groups)
            foreach (var q in g.Questions)
            {
                var tag = $"Part {p.PartNumber} / câu {q.OrderNo}";
                if (!orderNos.Add(q.OrderNo)) errors.Add($"{tag}: orderNo bị trùng.");
                var expected = p.PartNumber == 2 ? 3 : (p.PartNumber == 1 ? 4 : 4);
                if (q.Options.Count < 3 || q.Options.Count > 4) errors.Add($"{tag}: số phương án phải là 3 hoặc 4.");
                else if (p.PartNumber == 2 && q.Options.Count != 3) errors.Add($"{tag}: Part 2 phải có 3 phương án.");
                else if (p.PartNumber != 2 && q.Options.Count != expected) errors.Add($"{tag}: cần {expected} phương án.");
                var idx = string.IsNullOrEmpty(q.CorrectOption) ? -1 : char.ToUpperInvariant(q.CorrectOption[0]) - 'A';
                if (idx < 0 || idx >= q.Options.Count) errors.Add($"{tag}: correctOption '{q.CorrectOption}' không hợp lệ.");
                if (q.DifficultyLevel is < 1 or > 5) errors.Add($"{tag}: difficultyLevel phải 1–5.");
            }
        }
        return errors;
    }

    public async Task<Exam> ImportAsync(ExamJson e, CancellationToken ct = default)
    {
        var exam = new Exam { Code = e.Code.Trim(), Title = e.Title.Trim(), Type = string.IsNullOrWhiteSpace(e.Type) ? "MINI" : e.Type.ToUpperInvariant(), DurationSec = e.DurationSec > 0 ? e.DurationSec : 2700 };
        var gi = 0;
        foreach (var p in e.Parts.OrderBy(x => x.PartNumber))
        {
            var part = new ExamPart { PartNumber = p.PartNumber, Instruction = p.Instruction };
            foreach (var g in p.Groups)
            {
                var group = new QuestionGroup
                {
                    Key = g.Key, PassageHtml = g.PassageHtml, ImageFile = g.ImageFile, AudioFile = g.AudioFile,
                    Accent = g.Accent, TranscriptJson = Json.Ser(g.Transcript), OrderNo = ++gi
                };
                foreach (var q in g.Questions.OrderBy(x => x.OrderNo))
                {
                    group.Questions.Add(new Question
                    {
                        PartNumber = p.PartNumber, OrderNo = q.OrderNo, Content = q.Content, OptionsJson = Json.Ser(q.Options),
                        CorrectOption = q.CorrectOption.Trim().ToUpperInvariant(), SkillTag = q.SkillTag, TrapTagsJson = Json.Ser(q.TrapTags),
                        TargetBand = q.TargetBand, DifficultyLevel = q.DifficultyLevel, TranslationVi = q.TranslationVi, ExplanationBase = q.ExplanationBase
                    });
                }
                part.Groups.Add(group);
            }
            exam.Parts.Add(part);
        }
        _db.Exams.Add(exam);
        await _db.SaveChangesAsync(ct);
        return exam;
    }

    public async Task<bool> ExistsAsync(string code, CancellationToken ct = default) =>
        await _db.Exams.AnyAsync(x => x.Code == code, ct);
}
