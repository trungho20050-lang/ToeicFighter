using Microsoft.EntityFrameworkCore;
using ToeicPulse.Api.Domain;

namespace ToeicPulse.Api.Data;

public class AppDbContext : DbContext
{
    public AppDbContext(DbContextOptions<AppDbContext> options) : base(options) { }

    public DbSet<User> Users => Set<User>();
    public DbSet<RefreshToken> RefreshTokens => Set<RefreshToken>();
    public DbSet<Exam> Exams => Set<Exam>();
    public DbSet<ExamPart> ExamParts => Set<ExamPart>();
    public DbSet<QuestionGroup> QuestionGroups => Set<QuestionGroup>();
    public DbSet<Question> Questions => Set<Question>();
    public DbSet<ExamAttempt> ExamAttempts => Set<ExamAttempt>();
    public DbSet<AttemptAnswer> AttemptAnswers => Set<AttemptAnswer>();
    public DbSet<AiExplanationCache> AiExplanationCaches => Set<AiExplanationCache>();
    public DbSet<MistakeLog> MistakeLogs => Set<MistakeLog>();
    public DbSet<SrsFlashcard> SrsFlashcards => Set<SrsFlashcard>();
    public DbSet<Subscription> Subscriptions => Set<Subscription>();
    public DbSet<QuestionReport> QuestionReports => Set<QuestionReport>();
    public DbSet<PhoneOtp> PhoneOtps => Set<PhoneOtp>();

    protected override void OnModelCreating(ModelBuilder b)
    {
        b.Entity<User>().HasIndex(u => u.Email).IsUnique();
        b.Entity<RefreshToken>().HasIndex(t => t.Token).IsUnique();
        b.Entity<Exam>().HasIndex(e => e.Code).IsUnique();
        b.Entity<ExamPart>().HasOne(p => p.Exam).WithMany(e => e.Parts).HasForeignKey(p => p.ExamId).OnDelete(DeleteBehavior.Cascade);
        b.Entity<QuestionGroup>().HasOne(g => g.Part).WithMany(p => p.Groups).HasForeignKey(g => g.PartId).OnDelete(DeleteBehavior.Cascade);
        b.Entity<Question>().HasOne(q => q.Group).WithMany(g => g.Questions).HasForeignKey(q => q.GroupId).OnDelete(DeleteBehavior.Cascade);
        b.Entity<ExamAttempt>().HasOne(a => a.Exam).WithMany().HasForeignKey(a => a.ExamId).OnDelete(DeleteBehavior.SetNull);
        b.Entity<ExamAttempt>().HasIndex(a => new { a.UserId, a.Status });
        b.Entity<AttemptAnswer>().HasOne(a => a.Attempt).WithMany(a => a.Answers).HasForeignKey(a => a.AttemptId).OnDelete(DeleteBehavior.Cascade);
        b.Entity<AttemptAnswer>().HasIndex(a => new { a.AttemptId, a.QuestionId }).IsUnique();
        b.Entity<AiExplanationCache>().HasIndex(c => new { c.QuestionId, c.ChosenWrongOption }).IsUnique();
        b.Entity<MistakeLog>().HasIndex(m => new { m.UserId, m.QuestionId }).IsUnique();
        b.Entity<MistakeLog>().HasOne(m => m.Question).WithMany().HasForeignKey(m => m.QuestionId).OnDelete(DeleteBehavior.Cascade);
        b.Entity<SrsFlashcard>().HasIndex(c => new { c.UserId, c.DueAt });
        b.Entity<PhoneOtp>().HasIndex(o => new { o.UserId, o.PhoneNumber, o.CreatedAt });
    }
}
