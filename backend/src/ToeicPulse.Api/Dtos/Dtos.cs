using System.Text.Json;
using System.Text.Json.Serialization;

namespace ToeicPulse.Api.Dtos;

public static class Json
{
    public static readonly JsonSerializerOptions Opts = new(JsonSerializerDefaults.Web)
    {
        DefaultIgnoreCondition = JsonIgnoreCondition.Never,
        PropertyNameCaseInsensitive = true
    };
    public static string Ser<T>(T v) => JsonSerializer.Serialize(v, Opts);
    public static T De<T>(string? s, T fallback)
    {
        if (string.IsNullOrWhiteSpace(s)) return fallback;
        try { return JsonSerializer.Deserialize<T>(s, Opts) ?? fallback; } catch { return fallback; }
    }
}

public static class Labels
{
    public static readonly Dictionary<int, string> Parts = new()
    {
        [1] = "Tranh tả người/vật", [2] = "Hỏi – Đáp", [3] = "Hội thoại", [4] = "Bài nói",
        [5] = "Hoàn thành câu", [6] = "Hoàn thành đoạn văn", [7] = "Đọc hiểu"
    };

    public static readonly Dictionary<string, string> Traps = new()
    {
        ["HOMOPHONE"] = "Bẫy đồng âm", ["WORD_FORM"] = "Bẫy từ loại",
        ["PARAPHRASE"] = "Bẫy diễn đạt lại (paraphrase)", ["TENSE_VOICE"] = "Bẫy thì/thể",
        ["PREPOSITION"] = "Bẫy giới từ", ["DISTRACTOR_KEYWORD"] = "Bẫy từ khóa gây nhiễu",
        ["SIMILAR_SOUND"] = "Bẫy âm gần giống", ["WRONG_SPEAKER"] = "Bẫy nhầm người nói",
        ["NOT_MENTIONED"] = "Bẫy thông tin không được đề cập", ["CONJUNCTION"] = "Bẫy liên từ",
        ["VOCAB_COLLOCATION"] = "Bẫy từ vựng/collocation", ["GENERAL"] = "Lỗi chung"
    };

    public static string Part(int p) => Parts.TryGetValue(p, out var s) ? s : $"Part {p}";
    public static string Trap(string t) => Traps.TryGetValue(t, out var s) ? s : t;
    public static bool IsListening(int part) => part <= 4;

    public static readonly Dictionary<int, int> PaceBenchmarkSec = new()
    {
        [1] = 15, [2] = 10, [3] = 25, [4] = 25, [5] = 30, [6] = 40, [7] = 65
    };
}

// ---------- Auth ----------
public record RegisterRequest(string Email, string Password, string FullName, int? TargetScore, DateTime? ExamDate);
public record LoginRequest(string Email, string Password);
public record GoogleRequest(string? Email, string? FullName);
public record RefreshRequest(string RefreshToken);
public record LogoutRequest(string? RefreshToken);
public record GoalsRequest(int TargetScore, DateTime? ExamDate);
public record SendOtpRequest(string PhoneNumber);
public record SendOtpResult(string MaskedPhone, int ExpiresInSec, int CooldownSec, string DeliveryMode, string? DevOtpPreview);
public record VerifyOtpRequest(string PhoneNumber, string Code);
public record UserDto(int Id, string Email, string FullName, string Role, string Tier, int TargetScore, DateTime? ExamDate, int StreakDays, bool HasCompletedPlacement, string AuthProvider, string? PhoneNumber, bool PhoneVerified);
public record AuthResult(string AccessToken, string RefreshToken, UserDto User);

// ---------- Exams ----------
public record ExamListItem(int Id, string Code, string Title, string Type, int TotalQuestions, int DurationSec, Dictionary<string, int> PartCounts);
public record ReportQuestionRequest(int QuestionId, string Reason);

// ---------- Attempts ----------
public record StartAttemptRequest(int ExamId, string Mode, int[]? Parts);
public record AnswerInput(int QuestionId, string? SelectedOption, int TimeSpentSec, bool IsFlagged);
public record AutosaveRequest(List<AnswerInput>? Answers, int? RemainingSec);
public record SubmitRequest(List<AnswerInput>? Answers);
public record AnswerDto(int QuestionId, string? SelectedOption, int TimeSpentSec, bool IsFlagged);
public record PayloadQuestion(int Id, int OrderNo, int PartNumber, string Content, List<string> Options);
public record PayloadGroup(int Id, string? PassageHtml, string? ImageUrl, string? AudioUrl, string? Accent, List<PayloadQuestion> Questions);
public record PayloadPart(int PartNumber, string Instruction, List<PayloadGroup> Groups);
public record AttemptPayload(int Id, int ExamId, string ExamTitle, string Mode, string Status, DateTime StartedAt, DateTime? ExpiresAt,
    int RemainingSec, int DurationSec, List<PayloadPart> Parts, List<AnswerDto> Answers);
public record AutosaveResult(DateTime SavedAt, int RemainingSec);
public record TranscriptLine(string Speaker, string Text, int StartMs, int EndMs);
public record AiExplanation(string TrapType, string TrapNameVi, string WhyWrongVi, List<string> KeywordEvidence, string CorrectReasoningVi, string ProTipVi, string ModelUsed);
public record ReviewQuestion(int Id, int OrderNo, int PartNumber, string Content, List<string> Options, string CorrectOption, string? SelectedOption,
    bool IsCorrect, int TimeSpentSec, bool IsFlagged, string TranslationVi, string ExplanationBase, string SkillTag, List<string> TrapTags, AiExplanation? AiExplanation);
public record ReviewGroup(int Id, string? PassageHtml, string? ImageUrl, string? AudioUrl, string? Accent, List<TranscriptLine> Transcript, List<ReviewQuestion> Questions);
public record ReviewPart(int PartNumber, string Instruction, List<ReviewGroup> Groups);
public record PartStat(int PartNumber, int Correct, int Total, double AvgSec);
public record ReviewPayload(int Id, string ExamTitle, string Mode, string Status, DateTime? SubmittedAt, int? ListenScore, int? ReadScore, int? TotalScore,
    int CorrectCount, int TotalCount, int ListenCorrect, int ListenTotal, int ReadCorrect, int ReadTotal, List<PartStat> PartStats, List<ReviewPart> Parts);
public record HistoryItem(int Id, string ExamTitle, string Mode, string Status, int? ListenScore, int? ReadScore, int? TotalScore, DateTime? SubmittedAt);

// ---------- Placement ----------
public record PlacementQuestion(int Id, int PartNumber, string Content, List<string> Options, string? PassageHtml, string? ImageUrl, string? AudioUrl, List<VoiceLine>? TranscriptForVoice);
public record VoiceLine(string Speaker, string Text);
public record PlacementStartResult(int AttemptId, int Total, int Answered, PlacementQuestion Question);
public record PlacementAnswerRequest(int QuestionId, string? SelectedOption, int TimeSpentSec);
public record PlacementAnswerResult(bool IsCorrect, int Answered, int Total, bool Done, PlacementQuestion? Question);
public record RadarPoint(int Part, string Label, double Score);
public record Weakness(int Part, string Label, string Reason);
public record RoadmapDay(int Day, string Focus, List<string> Tasks);
public record PlacementResult(int EstimatedListening, int EstimatedReading, int EstimatedTotal, string BandLabel,
    List<RadarPoint> Radar, List<Weakness> TopWeaknesses, List<RoadmapDay> Roadmap30Days);

// ---------- AI / mistakes ----------
public record ExplainMistakeRequest(int QuestionId, string ChosenOption);
public record ExplainMistakeResponse(AiExplanation Explanation, bool CacheHit, string CacheTier, long LatencyMs);
public record MistakeQuestion(string Content, List<string> Options, string? PassageHtml, string? ImageUrl, string? AudioUrl);
public record MistakeItem(int Id, int QuestionId, int PartNumber, string TrapType, string TrapNameVi, int MasteryLevel, DateTime NextReviewAt, bool IsDue,
    MistakeQuestion Question, string ChosenOption, AiExplanation? AiExplanation);
public record PracticeCheckRequest(string SelectedOption);
public record PracticeCheckResult(bool IsCorrect, string CorrectOption, int MasteryLevel, DateTime NextReviewAt);

// ---------- Flashcards ----------
public record FlashcardDto(int Id, string Word, string Phonetic, string Meaning, string ContextSentence, string AudioClipUrl, int IntervalDays, double EaseFactor, int Repetitions, DateTime DueAt);
public record CreateFlashcardRequest(string Word, string? Phonetic, string Meaning, string? ContextSentence, string? AudioClipUrl);
public record ReviewFlashcardRequest(int Quality);
public record FlashcardStats(int Total, int Due, int? Limit);
public record VocabLookup(string Word, string Phonetic, string MeaningVi, string PartOfSpeech, string ExampleNoteVi);

// ---------- Daily sprint ----------
public record DrillItem(int QuestionId, int PartNumber, string Content, List<string> Options, string? PassageHtml, string? ImageUrl, string? AudioUrl);
public record DailySprintPayload(string Date, bool CompletedToday, int EstimatedMinutes, List<FlashcardDto> Flashcards, List<MistakeItem> Mistakes, List<DrillItem> Drills);
public record DrillCheckRequest(int QuestionId, string SelectedOption);
public record DrillCheckResult(bool IsCorrect, string CorrectOption, string ExplanationBase);
public record SprintCompleteRequest(int FlashcardsReviewed, int MistakesPracticed, int DrillsCorrect, int DrillsTotal);
public record SprintCompleteResult(int StreakDays, bool CompletedToday);

// ---------- Analytics ----------
public record ScorePoint(string Date, int? Total, int? Listen, int? Read);
public record DashboardPayload(UserDto User, int? LatestScore, int TargetScore, int? DaysToExam, int StreakDays, int? ActiveAttemptId,
    int DueFlashcards, int DueMistakes, bool DailySprintDoneToday, List<RadarPoint> Radar, List<Weakness> TopWeaknesses, List<ScorePoint> ScoreHistory);
public record RadarDetail(int Part, string Label, double Score, int Correct, int Total);
public record PaceRow(int Part, double AvgSec, int BenchmarkSec, string Status, string? Warning);
public record SlowQuestion(int QuestionId, int PartNumber, int TimeSpentSec, string Content);
public record TrapFreq(string TrapType, string TrapNameVi, int Count);
public record PacePayload(List<PaceRow> Parts, List<SlowQuestion> Slowest, List<TrapFreq> TrapFrequency);

// ---------- Admin ----------
public record AdminExamItem(int Id, string Code, string Title, string Type, string Status, int TotalQuestions, DateTime CreatedAt);
public record ImportResult(int Id, string Code, int TotalQuestions);

// ---------- Exam import JSON ----------
public class ExamJson
{
    public string Code { get; set; } = "";
    public string Title { get; set; } = "";
    public string Type { get; set; } = "MINI";
    public int DurationSec { get; set; }
    public List<ExamPartJson> Parts { get; set; } = new();
}
public class ExamPartJson
{
    public int PartNumber { get; set; }
    public string Instruction { get; set; } = "";
    public List<ExamGroupJson> Groups { get; set; } = new();
}
public class ExamGroupJson
{
    public string Key { get; set; } = "";
    public string? PassageHtml { get; set; }
    public string? ImageFile { get; set; }
    public string? AudioFile { get; set; }
    public string? Accent { get; set; }
    public List<TranscriptLine> Transcript { get; set; } = new();
    public List<ExamQuestionJson> Questions { get; set; } = new();
}
public class ExamQuestionJson
{
    public int OrderNo { get; set; }
    public string Content { get; set; } = "";
    public List<string> Options { get; set; } = new();
    public string CorrectOption { get; set; } = "";
    public string SkillTag { get; set; } = "";
    public List<string> TrapTags { get; set; } = new();
    public string TargetBand { get; set; } = "650";
    public int DifficultyLevel { get; set; } = 3;
    public string TranslationVi { get; set; } = "";
    public string ExplanationBase { get; set; } = "";
}
