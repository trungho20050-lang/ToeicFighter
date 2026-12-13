namespace ToeicPulse.Api.Services;

/// <summary>
/// Quy đổi điểm TOEIC thang 990. Dùng bảng mốc (anchor) xấp xỉ bảng quy đổi ETS,
/// nội suy tuyến tính theo % số câu đúng, làm tròn bội số của 5.
/// Với bài mini/partial: % đúng của từng kỹ năng được quy đổi tương ứng.
/// </summary>
public static class ToeicScoreCalculator
{
    // (percent correct 0..100, scaled 5..495)
    private static readonly (double Pct, int Score)[] ListeningAnchors =
    {
        (0, 5), (5, 5), (15, 50), (30, 110), (50, 215), (65, 290), (75, 340), (85, 410), (90, 450), (95, 480), (100, 495)
    };

    private static readonly (double Pct, int Score)[] ReadingAnchors =
    {
        (0, 5), (10, 5), (20, 30), (30, 70), (50, 170), (60, 235), (75, 330), (85, 395), (90, 430), (95, 465), (100, 495)
    };

    public static int? Listening(int correct, int total) => total <= 0 ? null : Convert(ListeningAnchors, correct, total);
    public static int? Reading(int correct, int total) => total <= 0 ? null : Convert(ReadingAnchors, correct, total);

    public static int? Total(int? listening, int? reading) =>
        listening.HasValue && reading.HasValue ? listening.Value + reading.Value : null;

    private static int Convert((double Pct, int Score)[] anchors, int correct, int total)
    {
        var pct = Math.Clamp(100.0 * correct / total, 0, 100);
        double score = anchors[^1].Score;
        for (var i = 1; i < anchors.Length; i++)
        {
            if (pct <= anchors[i].Pct)
            {
                var (p0, s0) = anchors[i - 1];
                var (p1, s1) = anchors[i];
                score = s0 + (s1 - s0) * (pct - p0) / (p1 - p0);
                break;
            }
        }
        var rounded = (int)(Math.Round(score / 5.0, MidpointRounding.AwayFromZero) * 5);
        return Math.Clamp(rounded, 5, 495);
    }
}
