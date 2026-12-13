using ToeicPulse.Api.Services;
using Xunit;

namespace ToeicPulse.Tests;

public class ToeicScoreCalculatorTests
{
    [Fact]
    public void Listening_ReturnsNull_WhenTotalIsZero()
    {
        Assert.Null(ToeicScoreCalculator.Listening(0, 0));
    }

    [Fact]
    public void Reading_ReturnsNull_WhenTotalIsZero()
    {
        Assert.Null(ToeicScoreCalculator.Reading(0, 0));
    }

    [Theory]
    [InlineData(0, 100, 5)]
    [InlineData(5, 100, 5)]
    [InlineData(50, 100, 215)]
    [InlineData(85, 100, 410)]
    [InlineData(100, 100, 495)]
    [InlineData(21, 21, 495)]
    [InlineData(0, 21, 5)]
    public void Listening_ScalesAndRoundsToMultiplesOf5(int correct, int total, int expected)
    {
        var score = ToeicScoreCalculator.Listening(correct, total);
        Assert.NotNull(score);
        Assert.Equal(expected, score!.Value);
        Assert.Equal(0, score.Value % 5);
    }

    [Theory]
    [InlineData(0, 100, 5)]
    [InlineData(10, 100, 5)]
    [InlineData(50, 100, 170)]
    [InlineData(75, 100, 330)]
    [InlineData(100, 100, 495)]
    [InlineData(15, 15, 495)]
    public void Reading_ScalesAndRoundsToMultiplesOf5(int correct, int total, int expected)
    {
        var score = ToeicScoreCalculator.Reading(correct, total);
        Assert.NotNull(score);
        Assert.Equal(expected, score!.Value);
        Assert.Equal(0, score.Value % 5);
    }

    [Fact]
    public void Total_ReturnsSumOnlyWhenBothSkillsPresent()
    {
        Assert.Equal(990, ToeicScoreCalculator.Total(495, 495));
        Assert.Equal(500, ToeicScoreCalculator.Total(265, 235));
        Assert.Null(ToeicScoreCalculator.Total(300, null));
        Assert.Null(ToeicScoreCalculator.Total(null, 300));
    }
}
