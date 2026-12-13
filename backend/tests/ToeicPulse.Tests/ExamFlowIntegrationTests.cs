using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.Configuration;
using Xunit;

namespace ToeicPulse.Tests;

public class ToeicWebAppFactory : WebApplicationFactory<Program>, IAsyncLifetime
{
    private readonly string _dbPath = Path.Combine(Path.GetTempPath(), $"toeicpulse_test_{Guid.NewGuid():N}.db");

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        var examsPath = Path.GetFullPath(Path.Combine(AppContext.BaseDirectory, "..", "..", "..", "..", "..", "..", "content", "exams"));
        builder.UseSetting("Database:Provider", "Sqlite");
        builder.UseSetting("Database:ConnectionString", $"Data Source={_dbPath}");
        builder.UseSetting("Cache:Provider", "Memory");
        builder.UseSetting("AiSidecar:BaseUrl", "http://127.0.0.1:59999");
        builder.UseSetting("Content:ExamsPath", examsPath);
        builder.UseSetting("Jwt:Secret", "integration-test-jwt-secret-key-32-chars-minimum!");
        builder.UseSetting("Media:SigningKey", "integration-test-media-signing-key-32-chars-min!");
    }

    public Task InitializeAsync() => Task.CompletedTask;

    public new Task DisposeAsync()
    {
        try { if (File.Exists(_dbPath)) File.Delete(_dbPath); } catch { }
        return Task.CompletedTask;
    }
}

public class ExamFlowIntegrationTests : IClassFixture<ToeicWebAppFactory>
{
    private readonly HttpClient _client;
    private static readonly JsonSerializerOptions JsonOpts = new(JsonSerializerDefaults.Web);

    public ExamFlowIntegrationTests(ToeicWebAppFactory factory)
    {
        _client = factory.CreateClient();
    }

    private async Task<string> RegisterAndAuthAsync(string emailPrefix)
    {
        var email = $"{emailPrefix}_{Guid.NewGuid():N}@toeicpulse.vn";
        var resp = await _client.PostAsJsonAsync("/api/auth/register", new
        {
            email,
            password = "Password123!",
            fullName = "Test Student",
            targetScore = 750
        });
        resp.EnsureSuccessStatusCode();
        var body = await resp.Content.ReadFromJsonAsync<JsonElement>(JsonOpts);
        var token = body.GetProperty("accessToken").GetString()!;
        _client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);
        return token;
    }

    [Fact]
    public async Task FullExamFlow_HidesCorrectOptionBeforeSubmit_Scores990_LogsMistakes_AndCachesAiExplanation()
    {
        await RegisterAndAuthAsync("student");

        var meResp = await _client.GetAsync("/api/users/me");
        meResp.EnsureSuccessStatusCode();

        var examsResp = await _client.GetAsync("/api/exams");
        examsResp.EnsureSuccessStatusCode();
        var exams = await examsResp.Content.ReadFromJsonAsync<JsonElement>(JsonOpts);
        Assert.True(exams.GetArrayLength() >= 2);
        var examId = exams[0].GetProperty("id").GetInt32();

        // Start EXAM attempt
        var startResp = await _client.PostAsJsonAsync("/api/attempts/start", new { examId, mode = "EXAM" });
        startResp.EnsureSuccessStatusCode();
        var startRaw = await startResp.Content.ReadAsStringAsync();

        // Security check: correctOption MUST NOT leak while IN_PROGRESS
        Assert.DoesNotContain("correctOption", startRaw, StringComparison.OrdinalIgnoreCase);

        var attempt = JsonSerializer.Deserialize<JsonElement>(startRaw, JsonOpts);
        var attemptId = attempt.GetProperty("id").GetInt32();

        // Collect all question IDs and pick option A for all
        var qIds = new List<int>();
        string? signedAudioUrl = null;
        foreach (var part in attempt.GetProperty("parts").EnumerateArray())
        {
            foreach (var grp in part.GetProperty("groups").EnumerateArray())
            {
                if (signedAudioUrl == null && grp.TryGetProperty("audioUrl", out var au) && au.ValueKind == JsonValueKind.String)
                    signedAudioUrl = au.GetString();
                foreach (var q in grp.GetProperty("questions").EnumerateArray())
                    qIds.Add(q.GetProperty("id").GetInt32());
            }
        }
        Assert.True(qIds.Count >= 35);
        Assert.NotNull(signedAudioUrl);

        // Autosave partial answers
        var autosaveResp = await _client.PatchAsJsonAsync($"/api/attempts/{attemptId}/autosave", new
        {
            answers = qIds.Take(10).Select(id => new { questionId = id, selectedOption = "A", timeSpentSec = 22, isFlagged = false }).ToArray()
        });
        autosaveResp.EnsureSuccessStatusCode();

        // Submit attempt
        var submitResp = await _client.PostAsJsonAsync($"/api/attempts/{attemptId}/submit", new
        {
            answers = qIds.Select(id => new { questionId = id, selectedOption = "A", timeSpentSec = 20, isFlagged = false }).ToArray()
        });
        submitResp.EnsureSuccessStatusCode();
        var review = await submitResp.Content.ReadFromJsonAsync<JsonElement>(JsonOpts);

        Assert.Equal("SUBMITTED", review.GetProperty("status").GetString());
        Assert.InRange(review.GetProperty("listenScore").GetInt32(), 5, 495);
        Assert.InRange(review.GetProperty("readScore").GetInt32(), 5, 495);
        Assert.InRange(review.GetProperty("totalScore").GetInt32(), 10, 990);

        // Find a wrong answer to test MistakeLog + 2-tier AI Cache
        int? wrongQId = null;
        string? wrongChosen = null;
        foreach (var part in review.GetProperty("parts").EnumerateArray())
        foreach (var grp in part.GetProperty("groups").EnumerateArray())
        foreach (var q in grp.GetProperty("questions").EnumerateArray())
        {
            if (!q.GetProperty("isCorrect").GetBoolean())
            {
                wrongQId = q.GetProperty("id").GetInt32();
                wrongChosen = q.GetProperty("selectedOption").GetString();
                break;
            }
        }
        Assert.NotNull(wrongQId);

        // Mistake log should contain wrong questions
        var queueResp = await _client.GetAsync("/api/mistakes/review-queue?filter=all");
        queueResp.EnsureSuccessStatusCode();
        var queue = await queueResp.Content.ReadFromJsonAsync<JsonElement>(JsonOpts);
        Assert.True(queue.GetArrayLength() >= 1);

        // 1st call -> generates & caches
        var exp1 = await _client.PostAsJsonAsync("/api/ai/explain-mistake", new { questionId = wrongQId, chosenOption = wrongChosen });
        exp1.EnsureSuccessStatusCode();
        var body1 = await exp1.Content.ReadFromJsonAsync<JsonElement>(JsonOpts);
        Assert.False(body1.GetProperty("cacheHit").GetBoolean());

        // 2nd call -> hits L1_MEMORY cache
        var exp2 = await _client.PostAsJsonAsync("/api/ai/explain-mistake", new { questionId = wrongQId, chosenOption = wrongChosen });
        exp2.EnsureSuccessStatusCode();
        var body2 = await exp2.Content.ReadFromJsonAsync<JsonElement>(JsonOpts);
        Assert.True(body2.GetProperty("cacheHit").GetBoolean());
        Assert.Equal("L1_MEMORY", body2.GetProperty("cacheTier").GetString());
    }

    [Fact]
    public async Task FlashcardCreateAndSm2Review_UpdatesIntervalAndRepetitions()
    {
        await RegisterAndAuthAsync("fc");

        var createResp = await _client.PostAsJsonAsync("/api/flashcards", new
        {
            word = "itinerary",
            phonetic = "/aɪˈtɪnəreri/",
            meaning = "lịch trình chuyến đi",
            contextSentence = "Please check the updated itinerary."
        });
        createResp.EnsureSuccessStatusCode();
        var card = await createResp.Content.ReadFromJsonAsync<JsonElement>(JsonOpts);
        var cardId = card.GetProperty("id").GetInt32();

        var rev1 = await _client.PostAsJsonAsync($"/api/flashcards/{cardId}/review", new { quality = 4 });
        rev1.EnsureSuccessStatusCode();
        var c1 = await rev1.Content.ReadFromJsonAsync<JsonElement>(JsonOpts);
        Assert.Equal(1, c1.GetProperty("repetitions").GetInt32());
        Assert.Equal(1, c1.GetProperty("intervalDays").GetInt32());

        var rev2 = await _client.PostAsJsonAsync($"/api/flashcards/{cardId}/review", new { quality = 4 });
        rev2.EnsureSuccessStatusCode();
        var c2 = await rev2.Content.ReadFromJsonAsync<JsonElement>(JsonOpts);
        Assert.Equal(2, c2.GetProperty("repetitions").GetInt32());
        Assert.Equal(6, c2.GetProperty("intervalDays").GetInt32());
    }

    [Fact]
    public async Task Logout_RevokesRefreshTokenOnServer()
    {
        var email = $"logout_{Guid.NewGuid():N}@toeicpulse.vn";
        var reg = await _client.PostAsJsonAsync("/api/auth/register", new { email, password = "Password123!", fullName = "Logout Test" });
        reg.EnsureSuccessStatusCode();
        var body = await reg.Content.ReadFromJsonAsync<JsonElement>(JsonOpts);
        var access = body.GetProperty("accessToken").GetString()!;
        var refresh = body.GetProperty("refreshToken").GetString()!;

        _client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", access);
        var logout = await _client.PostAsJsonAsync("/api/auth/logout", new { refreshToken = refresh });
        Assert.Equal(HttpStatusCode.NoContent, logout.StatusCode);

        var retryRefresh = await _client.PostAsJsonAsync("/api/auth/refresh", new { refreshToken = refresh });
        Assert.Equal(HttpStatusCode.Unauthorized, retryRefresh.StatusCode);
    }
}
