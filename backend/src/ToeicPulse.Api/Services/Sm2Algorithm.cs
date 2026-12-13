namespace ToeicPulse.Api.Services;

public readonly record struct Sm2Result(int Repetitions, int IntervalDays, double EaseFactor);

/// <summary>Thuật toán lặp lại ngắt quãng SuperMemo SM-2 (quality 0..5).</summary>
public static class Sm2Algorithm
{
    public const double MinEase = 1.3;

    public static Sm2Result Apply(int quality, int repetitions, int intervalDays, double easeFactor)
    {
        quality = Math.Clamp(quality, 0, 5);
        if (quality < 3)
            return new Sm2Result(0, 1, easeFactor);

        var reps = repetitions + 1;
        var interval = reps switch
        {
            1 => 1,
            2 => 6,
            _ => (int)Math.Round(Math.Max(intervalDays, 1) * easeFactor, MidpointRounding.AwayFromZero)
        };
        var ef = easeFactor + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02));
        if (ef < MinEase) ef = MinEase;
        return new Sm2Result(reps, interval, Math.Round(ef, 4));
    }
}
