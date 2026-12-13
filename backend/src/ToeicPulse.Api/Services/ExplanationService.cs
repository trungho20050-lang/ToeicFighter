using System.Diagnostics;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Distributed;
using ToeicPulse.Api.Data;
using ToeicPulse.Api.Dtos;

namespace ToeicPulse.Api.Services;

/// <summary>Cache lời giải AI 2 tầng: L1 (Memory/Redis) → L2 (DB) → L3 (AI Sidecar).</summary>
public class ExplanationService
{
    private readonly AppDbContext _db;
    private readonly IDistributedCache _cache;
    private readonly AiSidecarClient _ai;

    public ExplanationService(AppDbContext db, IDistributedCache cache, AiSidecarClient ai)
    {
        _db = db; _cache = cache; _ai = ai;
    }

    private static string Key(int qid, string opt) => $"aiexp:{qid}:{opt}";

    public async Task<ExplainMistakeResponse?> ExplainAsync(int questionId, string chosenOption, CancellationToken ct = default)
    {
        var sw = Stopwatch.StartNew();
        chosenOption = (chosenOption ?? "").Trim().ToUpperInvariant();
        var key = Key(questionId, chosenOption);

        var l1 = await _cache.GetStringAsync(key, ct);
        if (l1 != null)
        {
            var ex = Json.De<AiExplanation?>(l1, null);
            if (ex != null) return new ExplainMistakeResponse(ex, true, "L1_MEMORY", sw.ElapsedMilliseconds);
        }

        var l2 = await _db.AiExplanationCaches.AsNoTracking().FirstOrDefaultAsync(c => c.QuestionId == questionId && c.ChosenWrongOption == chosenOption, ct);
        if (l2 != null)
        {
            var ex = Json.De<AiExplanation?>(l2.ExplanationJson, null);
            if (ex != null)
            {
                await _cache.SetStringAsync(key, l2.ExplanationJson, new DistributedCacheEntryOptions { SlidingExpiration = TimeSpan.FromHours(12) }, ct);
                return new ExplainMistakeResponse(ex, true, "L2_DB", sw.ElapsedMilliseconds);
            }
        }

        var q = await _db.Questions.Include(x => x.Group).AsNoTracking().FirstOrDefaultAsync(x => x.Id == questionId, ct);
        if (q == null) return null;
        var passage = AiSidecarClient.StripHtml(q.Group?.PassageHtml);
        var transcript = string.Join(" ", Json.De(q.Group?.TranscriptJson, new List<TranscriptLine>()).Select(t => $"{t.Speaker}: {t.Text}"));
        var generated = await _ai.ExplainAsync(q, chosenOption, string.IsNullOrEmpty(passage) ? transcript : passage, ct);

        var json = Json.Ser(generated);
        try
        {
            _db.AiExplanationCaches.Add(new Domain.AiExplanationCache { QuestionId = questionId, ChosenWrongOption = chosenOption, ExplanationJson = json, ModelUsed = generated.ModelUsed });
            await _db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException) { /* race: bản ghi đã tồn tại */ }
        await _cache.SetStringAsync(key, json, new DistributedCacheEntryOptions { SlidingExpiration = TimeSpan.FromHours(12) }, ct);
        return new ExplainMistakeResponse(generated, false, "L3_AI", sw.ElapsedMilliseconds);
    }
}
