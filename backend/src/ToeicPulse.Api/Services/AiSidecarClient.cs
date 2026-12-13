using System.Net.Http.Json;
using System.Text.Json;
using System.Text.RegularExpressions;
using ToeicPulse.Api.Domain;
using ToeicPulse.Api.Dtos;

namespace ToeicPulse.Api.Services;

public class AiSidecarOptions
{
    public string BaseUrl { get; set; } = "http://localhost:8001";
}

public record PlacementAnswerSample(int PartNumber, int Difficulty, bool IsCorrect, int TimeSpentSec);

/// <summary>Client gọi Python FastAPI AI Sidecar; có fallback cục bộ khi sidecar không chạy.</summary>
public class AiSidecarClient
{
    private readonly HttpClient _http;
    private readonly ILogger<AiSidecarClient> _log;

    public AiSidecarClient(HttpClient http, ILogger<AiSidecarClient> log)
    {
        _http = http;
        _log = log;
    }

    private static readonly JsonSerializerOptions Snake = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.SnakeCaseLower,
        PropertyNameCaseInsensitive = true
    };

    // ---------------- explain mistake ----------------
    public async Task<AiExplanation> ExplainAsync(Question q, string chosen, string passageOrTranscript, CancellationToken ct = default)
    {
        var options = Json.De(q.OptionsJson, new List<string>());
        var tags = Json.De(q.TrapTagsJson, new List<string>());
        try
        {
            var req = new
            {
                question_id = q.Id, part_number = q.PartNumber, content = q.Content, options,
                correct_option = q.CorrectOption, chosen_option = chosen, skill_tag = q.SkillTag, trap_tags = tags,
                passage_or_transcript = passageOrTranscript, explanation_base = q.ExplanationBase
            };
            var resp = await _http.PostAsJsonAsync("/ai/explain-mistake", req, Snake, ct);
            resp.EnsureSuccessStatusCode();
            var r = await resp.Content.ReadFromJsonAsync<SidecarExplain>(Snake, ct);
            if (r != null)
                return new AiExplanation(r.TrapType, r.TrapNameVi, r.WhyWrongVi, r.KeywordEvidence ?? new(), r.CorrectReasoningVi, r.ProTipVi, r.ModelUsed);
        }
        catch (Exception ex)
        {
            _log.LogWarning("AI sidecar explain failed ({Msg}); using local fallback", ex.Message);
        }
        return LocalExplain(q, chosen, options, tags);
    }

    private record SidecarExplain(string TrapType, string TrapNameVi, string WhyWrongVi, List<string>? KeywordEvidence, string CorrectReasoningVi, string ProTipVi, string ModelUsed);

    public static AiExplanation LocalExplain(Question q, string chosen, List<string> options, List<string> tags)
    {
        var trap = tags.FirstOrDefault() ?? (string.IsNullOrEmpty(q.SkillTag) ? "GENERAL" : q.SkillTag);
        string Opt(string letter)
        {
            var i = letter.Length > 0 ? char.ToUpperInvariant(letter[0]) - 'A' : -1;
            return i >= 0 && i < options.Count ? options[i] : "";
        }
        var chosenText = Opt(chosen);
        var correctText = Opt(q.CorrectOption);
        var why = $"Bạn chọn ({chosen}) \"{chosenText}\" — đây là {Labels.Trap(trap).ToLowerInvariant()} được cài có chủ đích. ";
        why += trap switch
        {
            "WORD_FORM" => "Phương án này sai từ loại so với vị trí trống trong câu (cần xác định danh từ/động từ/tính từ/trạng từ).",
            "PARAPHRASE" => "Nội dung nghe/đọc được diễn đạt lại bằng từ khác nên dễ bị đánh lừa bởi từ giống nguyên văn.",
            "HOMOPHONE" or "SIMILAR_SOUND" => "Phương án có âm gần giống từ trong bài nghe nhưng ý nghĩa hoàn toàn khác.",
            "TENSE_VOICE" => "Thì hoặc thể của động từ không khớp với mốc thời gian/chủ ngữ trong câu.",
            "PREPOSITION" => "Giới từ không đi với danh từ/động từ đứng trước theo cấu trúc quen dùng.",
            _ => "Phương án này chứa từ khóa gây nhiễu nhưng không trả lời đúng ý hỏi."
        };
        return new AiExplanation(trap, Labels.Trap(trap), why,
            new List<string> { chosenText, correctText }.Where(s => !string.IsNullOrWhiteSpace(s)).ToList(),
            $"Đáp án đúng là ({q.CorrectOption}) \"{correctText}\". {q.ExplanationBase}".Trim(),
            "Gạch bỏ phương án chứa từ khóa lặp lại nguyên văn và xác định ý chính của câu trước khi chọn.",
            "local-fallback");
    }

    // ---------------- placement ----------------
    public async Task<(double Theta, int NextDifficulty)> NextStepAsync(double theta, int difficulty, bool isCorrect, int answered, int total, CancellationToken ct = default)
    {
        try
        {
            var resp = await _http.PostAsJsonAsync("/ai/placement/next-step", new { theta, difficulty, is_correct = isCorrect, answered, total }, Snake, ct);
            resp.EnsureSuccessStatusCode();
            var r = await resp.Content.ReadFromJsonAsync<NextStepResp>(Snake, ct);
            if (r != null) return (r.Theta, Math.Clamp(r.NextDifficulty, 1, 5));
        }
        catch (Exception ex) { _log.LogWarning("AI sidecar next-step failed ({Msg}); local IRT", ex.Message); }
        var newTheta = Math.Clamp(theta + (isCorrect ? 0.5 : -0.5) * (1.0 / (1 + answered * 0.15)), -3, 3);
        return (newTheta, Math.Clamp((int)Math.Round(3 + newTheta * 1.0), 1, 5));
    }
    private record NextStepResp(double Theta, int NextDifficulty);

    public async Task<PlacementResult> DiagnoseAsync(List<PlacementAnswerSample> answers, int? target, CancellationToken ct = default)
    {
        try
        {
            var req = new
            {
                answers = answers.Select(a => new { part_number = a.PartNumber, difficulty = a.Difficulty, is_correct = a.IsCorrect, time_spent_sec = a.TimeSpentSec }),
                target_score = target
            };
            var resp = await _http.PostAsJsonAsync("/ai/placement/diagnose", req, Snake, ct);
            resp.EnsureSuccessStatusCode();
            var r = await resp.Content.ReadFromJsonAsync<DiagResp>(Snake, ct);
            if (r != null)
                return new PlacementResult(r.EstimatedListening, r.EstimatedReading, r.EstimatedTotal, r.BandLabel,
                    r.RadarParts.Select(x => new RadarPoint(x.Part, x.Label, x.Score)).ToList(),
                    r.TopWeaknesses.Select(x => new Weakness(x.Part, x.Label, x.Reason)).ToList(),
                    r.Roadmap30Days.Select(x => new RoadmapDay(x.Day, x.Focus, x.Tasks)).ToList());
        }
        catch (Exception ex) { _log.LogWarning("AI sidecar diagnose failed ({Msg}); local fallback", ex.Message); }
        return LocalDiagnose(answers);
    }
    private record DiagRadar(int Part, string Label, double Score);
    private record DiagWeak(int Part, string Label, string Reason);
    private record DiagDay(int Day, string Focus, List<string> Tasks);
    private record DiagResp(int EstimatedListening, int EstimatedReading, int EstimatedTotal, string BandLabel,
        List<DiagRadar> RadarParts, List<DiagWeak> TopWeaknesses, List<DiagDay> Roadmap30Days);

    public static PlacementResult LocalDiagnose(List<PlacementAnswerSample> answers)
    {
        double Weighted(IEnumerable<PlacementAnswerSample> xs)
        {
            var l = xs.ToList();
            if (l.Count == 0) return 0;
            var max = l.Sum(a => a.Difficulty);
            var got = l.Where(a => a.IsCorrect).Sum(a => a.Difficulty);
            return 100.0 * got / Math.Max(max, 1);
        }
        var radar = Enumerable.Range(1, 7)
            .Select(p => new RadarPoint(p, Labels.Part(p), Math.Round(Weighted(answers.Where(a => a.PartNumber == p)), 1))).ToList();
        var listen = ToeicScoreCalculator.Listening((int)Math.Round(Weighted(answers.Where(a => a.PartNumber <= 4))), 100) ?? 5;
        var read = ToeicScoreCalculator.Reading((int)Math.Round(Weighted(answers.Where(a => a.PartNumber >= 5))), 100) ?? 5;
        var total = listen + read;
        var weak = radar.OrderBy(r => r.Score).Take(3)
            .Select(r => new Weakness(r.Part, r.Label, $"Độ chính xác có trọng số chỉ đạt {r.Score:0}% ở Part {r.Part}.")).ToList();
        var roadmap = Enumerable.Range(1, 30).Select(d =>
        {
            var w = weak[(d - 1) % weak.Count];
            return new RoadmapDay(d, $"Part {w.Part} – {w.Label}",
                new List<string> { "Ôn flashcard đến hạn", $"Luyện 6 câu Part {w.Part}", "Xem lại sổ lỗi sai" });
        }).ToList();
        return new PlacementResult(listen, read, total, Band(total), radar, weak, roadmap);
    }

    public static string Band(int total) => total switch
    {
        < 250 => "Sơ cấp (<250)", < 450 => "Cơ bản (250–450)", < 650 => "Trung cấp (450–650)",
        < 800 => "Khá (650–800)", _ => "Giỏi (800+)"
    };

    // ---------------- vocab ----------------
    public async Task<VocabLookup> LookupAsync(string word, string? context, CancellationToken ct = default)
    {
        try
        {
            var resp = await _http.PostAsJsonAsync("/ai/vocab/lookup", new { word, context }, Snake, ct);
            resp.EnsureSuccessStatusCode();
            var r = await resp.Content.ReadFromJsonAsync<VocabResp>(Snake, ct);
            if (r != null) return new VocabLookup(r.Word, r.Phonetic, r.MeaningVi, r.PartOfSpeech, r.ExampleNoteVi);
        }
        catch (Exception ex) { _log.LogWarning("AI sidecar vocab failed ({Msg})", ex.Message); }
        return new VocabLookup(word, "", "(chưa có nghĩa — hãy tự nhập)", "", "AI Sidecar chưa sẵn sàng.");
    }
    private record VocabResp(string Word, string Phonetic, string MeaningVi, string PartOfSpeech, string ExampleNoteVi);

    public static string StripHtml(string? html) =>
        string.IsNullOrEmpty(html) ? "" : Regex.Replace(Regex.Replace(html, "<[^>]+>", " "), "\\s+", " ").Trim();
}
