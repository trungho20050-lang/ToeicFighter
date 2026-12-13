using ToeicPulse.Api.Services;
using Xunit;

namespace ToeicPulse.Tests;

public class Sm2AlgorithmTests
{
    [Fact]
    public void Good_FollowsStandardIntervalProgression()
    {
        var r1 = Sm2Algorithm.Apply(4, 0, 0, 2.5);
        Assert.Equal(1, r1.Repetitions);
        Assert.Equal(1, r1.IntervalDays);

        var r2 = Sm2Algorithm.Apply(4, r1.Repetitions, r1.IntervalDays, r1.EaseFactor);
        Assert.Equal(2, r2.Repetitions);
        Assert.Equal(6, r2.IntervalDays);

        var r3 = Sm2Algorithm.Apply(4, r2.Repetitions, r2.IntervalDays, r2.EaseFactor);
        Assert.Equal(3, r3.Repetitions);
        Assert.Equal((int)Math.Round(6 * r2.EaseFactor, MidpointRounding.AwayFromZero), r3.IntervalDays);
    }

    [Theory]
    [InlineData(0)]
    [InlineData(1)]
    [InlineData(2)]
    public void AgainOrLowQuality_ResetsRepetitionsAndIntervalToOne(int quality)
    {
        var res = Sm2Algorithm.Apply(quality, 5, 30, 2.6);
        Assert.Equal(0, res.Repetitions);
        Assert.Equal(1, res.IntervalDays);
    }

    [Fact]
    public void Easy_IncreasesEaseFactor()
    {
        var res = Sm2Algorithm.Apply(5, 1, 1, 2.5);
        Assert.True(res.EaseFactor > 2.5);
    }

    [Fact]
    public void Hard_DecreasesEaseFactor_RespectingFloor()
    {
        var ef = 1.35;
        var res = Sm2Algorithm.Apply(3, 2, 6, ef);
        Assert.True(res.EaseFactor >= Sm2Algorithm.MinEase);
        Assert.True(res.EaseFactor < ef);

        var floored = Sm2Algorithm.Apply(3, 2, 6, Sm2Algorithm.MinEase);
        Assert.Equal(Sm2Algorithm.MinEase, floored.EaseFactor);
    }
}
