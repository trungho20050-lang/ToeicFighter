namespace ToeicPulse.Api.Domain;

public class User
{
    public int Id { get; set; }
    public string Email { get; set; } = "";
    public string PasswordHash { get; set; } = "";
    public string FullName { get; set; } = "";
    public string Role { get; set; } = "USER";      // USER | ADMIN
    public string Tier { get; set; } = "FREE";      // FREE | PRO
    public string AuthProvider { get; set; } = "LOCAL"; // LOCAL | GOOGLE
    public string? PhoneNumber { get; set; }
    public bool PhoneVerified { get; set; }
    public int TargetScore { get; set; } = 650;
    public DateTime? ExamDate { get; set; }
    public int StreakDays { get; set; }
    public DateTime? LastStudyDate { get; set; }
    public DateTime? LastSprintDate { get; set; }
    public bool HasCompletedPlacement { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

public class RefreshToken
{
    public int Id { get; set; }
    public int UserId { get; set; }
    public string Token { get; set; } = "";
    public DateTime ExpiresAt { get; set; }
    public bool Revoked { get; set; }
}

public class Exam
{
    public int Id { get; set; }
    public string Code { get; set; } = "";
    public string Title { get; set; } = "";
    public string Type { get; set; } = "MINI";
    public int DurationSec { get; set; }
    public string Status { get; set; } = "PUBLISHED";
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public List<ExamPart> Parts { get; set; } = new();
}

public class ExamPart
{
    public int Id { get; set; }
    public int ExamId { get; set; }
    public Exam? Exam { get; set; }
    public int PartNumber { get; set; }
    public string Instruction { get; set; } = "";
    public List<QuestionGroup> Groups { get; set; } = new();
}

public class QuestionGroup
{
    public int Id { get; set; }
    public int PartId { get; set; }
    public ExamPart? Part { get; set; }
    public string Key { get; set; } = "";
    public string? PassageHtml { get; set; }
    public string? ImageFile { get; set; }
    public string? AudioFile { get; set; }
    public string? Accent { get; set; }
    public string TranscriptJson { get; set; } = "[]";
    public int OrderNo { get; set; }
    public List<Question> Questions { get; set; } = new();
}

public class Question
{
    public int Id { get; set; }
    public int GroupId { get; set; }
    public QuestionGroup? Group { get; set; }
    public int PartNumber { get; set; }
    public int OrderNo { get; set; }
    public string Content { get; set; } = "";
    public string OptionsJson { get; set; } = "[]";
    public string CorrectOption { get; set; } = "A";
    public string SkillTag { get; set; } = "";
    public string TrapTagsJson { get; set; } = "[]";
    public string TargetBand { get; set; } = "650";
    public int DifficultyLevel { get; set; } = 3;
    public string TranslationVi { get; set; } = "";
    public string ExplanationBase { get; set; } = "";
}

public class ExamAttempt
{
    public int Id { get; set; }
    public int UserId { get; set; }
    public int? ExamId { get; set; }
    public Exam? Exam { get; set; }
    public string Mode { get; set; } = "EXAM";          // EXAM | PRACTICE | PLACEMENT
    public string Status { get; set; } = "IN_PROGRESS"; // IN_PROGRESS | SUBMITTED
    public string SelectedPartsJson { get; set; } = "[]";
    public DateTime StartedAt { get; set; } = DateTime.UtcNow;
    public DateTime? ExpiresAt { get; set; }
    public DateTime? SubmittedAt { get; set; }
    public int? ListenScore { get; set; }
    public int? ReadScore { get; set; }
    public string PlacementStateJson { get; set; } = "{}";
    public string PlacementResultJson { get; set; } = "";
    public List<AttemptAnswer> Answers { get; set; } = new();
}

public class AttemptAnswer
{
    public int Id { get; set; }
    public int AttemptId { get; set; }
    public ExamAttempt? Attempt { get; set; }
    public int QuestionId { get; set; }
    public string? SelectedOption { get; set; }
    public bool IsCorrect { get; set; }
    public int TimeSpentSec { get; set; }
    public bool IsFlagged { get; set; }
}

public class AiExplanationCache
{
    public int Id { get; set; }
    public int QuestionId { get; set; }
    public string ChosenWrongOption { get; set; } = "";
    public string ExplanationJson { get; set; } = "{}";
    public string ModelUsed { get; set; } = "";
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

public class MistakeLog
{
    public int Id { get; set; }
    public int UserId { get; set; }
    public int QuestionId { get; set; }
    public Question? Question { get; set; }
    public string ChosenOption { get; set; } = "";
    public string TrapType { get; set; } = "GENERAL";
    public int MasteryLevel { get; set; }                // 0..5
    public DateTime NextReviewAt { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

public class SrsFlashcard
{
    public int Id { get; set; }
    public int UserId { get; set; }
    public string Word { get; set; } = "";
    public string Phonetic { get; set; } = "";
    public string Meaning { get; set; } = "";
    public string ContextSentence { get; set; } = "";
    public string AudioClipUrl { get; set; } = "";
    public int Repetitions { get; set; }
    public int IntervalDays { get; set; }
    public double EaseFactor { get; set; } = 2.5;
    public DateTime DueAt { get; set; } = DateTime.UtcNow;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

public class Subscription
{
    public int Id { get; set; }
    public int UserId { get; set; }
    public string PlanCode { get; set; } = "";
    public int AmountVnd { get; set; }
    public string Status { get; set; } = "PENDING";
    public DateTime StartedAt { get; set; } = DateTime.UtcNow;
    public DateTime? ExpiredAt { get; set; }
    public string PaymentRef { get; set; } = "";
}

public class QuestionReport
{
    public int Id { get; set; }
    public int UserId { get; set; }
    public int QuestionId { get; set; }
    public string Reason { get; set; } = "";
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

public class PhoneOtp
{
    public int Id { get; set; }
    public int UserId { get; set; }
    public string PhoneNumber { get; set; } = "";
    public string CodeHash { get; set; } = "";
    public DateTime ExpiresAt { get; set; }
    public int AttemptCount { get; set; }
    public bool IsUsed { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
