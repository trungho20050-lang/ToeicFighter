import { findVocabByWord, getTopicById } from "@/data/toeic600";
import type { AiExplanation, Lookup, PlacementResult, RadarPoint, Weakness } from "@/types/toeic";

export const PART_LABELS_VI: Record<number, string> = {
  1: "Tranh tả người/vật",
  2: "Hỏi – Đáp",
  3: "Hội thoại",
  4: "Bài nói",
  5: "Hoàn thành câu",
  6: "Hoàn thành đoạn văn",
  7: "Đọc hiểu",
};

export const TRAP_NAMES_VI: Record<string, string> = {
  HOMOPHONE: "Bẫy đồng âm",
  WORD_FORM: "Bẫy từ loại",
  PARAPHRASE: "Bẫy diễn đạt lại (paraphrase)",
  TENSE_VOICE: "Bẫy thì/thể",
  PREPOSITION: "Bẫy giới từ",
  DISTRACTOR_KEYWORD: "Bẫy từ khóa gây nhiễu",
  SIMILAR_SOUND: "Bẫy âm gần giống",
  WRONG_SPEAKER: "Bẫy nhầm người nói",
  NOT_MENTIONED: "Bẫy thông tin không được đề cập",
  CONJUNCTION: "Bẫy liên từ",
  VOCAB_COLLOCATION: "Bẫy từ vựng/collocation",
  GENERAL: "Lỗi chung",
};

export const PACE_BENCHMARK_SEC: Record<number, number> = {
  1: 15, 2: 10, 3: 25, 4: 25, 5: 30, 6: 40, 7: 65,
};

const LISTENING_ANCHORS: [number, number][] = [
  [0, 5], [5, 5], [15, 50], [30, 110], [50, 215], [65, 290],
  [75, 340], [85, 410], [90, 450], [95, 480], [100, 495],
];
const READING_ANCHORS: [number, number][] = [
  [0, 5], [10, 5], [20, 30], [30, 70], [50, 170], [60, 235],
  [75, 330], [85, 395], [90, 430], [95, 465], [100, 495],
];

function interp(anchors: [number, number][], correct: number, total: number): number {
  const pct = Math.max(0, Math.min(100, (100 * correct) / total));
  let val = anchors[anchors.length - 1][1];
  for (let i = 1; i < anchors.length; i++) {
    if (pct <= anchors[i][0]) {
      const [p0, s0] = anchors[i - 1];
      const [p1, s1] = anchors[i];
      val = s0 + ((s1 - s0) * (pct - p0)) / Math.max(p1 - p0, 1e-9);
      break;
    }
  }
  return Math.max(5, Math.min(495, Math.round(val / 5) * 5));
}

export const calcListening = (correct: number, total: number) => (total <= 0 ? null : interp(LISTENING_ANCHORS, correct, total));
export const calcReading = (correct: number, total: number) => (total <= 0 ? null : interp(READING_ANCHORS, correct, total));
export const calcTotal = (l: number | null, r: number | null) => (l !== null && r !== null ? l + r : null);

export function bandLabel(total: number): string {
  if (total < 250) return "Sơ cấp (<250)";
  if (total < 450) return "Cơ bản (250–450)";
  if (total < 650) return "Trung cấp (450–650)";
  if (total < 800) return "Khá (650–800)";
  return "Giỏi (800+)";
}

export function applySm2(quality: number, repetitions: number, intervalDays: number, easeFactor: number) {
  const q = Math.max(0, Math.min(5, Math.round(quality)));
  const safeEf = Math.max(1.3, Number.isFinite(easeFactor) ? easeFactor : 2.5);
  const safeInterval = Math.max(0, Number.isFinite(intervalDays) ? intervalDays : 0);

  if (q < 3) {
    return {
      repetitions: 0,
      intervalDays: 0,
      easeFactor: Math.max(1.3, Number((safeEf - 0.2).toFixed(4))),
      nextDueMs: 10 * 60_000, // Re-queue in 10 minutes
    };
  }

  const reps = repetitions + 1;
  let interval: number;
  let nextEf = safeEf;

  if (q === 3) {
    interval = repetitions === 0 ? 1 : Math.max(1, Math.round(Math.max(safeInterval, 1) * 1.2));
    nextEf = Math.max(1.3, Number((safeEf - 0.14).toFixed(4)));
  } else if (q === 4) {
    interval = reps === 1 ? 1 : reps === 2 ? 6 : Math.round(Math.max(safeInterval, 1) * safeEf);
    nextEf = safeEf;
  } else {
    interval =
      repetitions === 0
        ? 4
        : Math.max(safeInterval + 2, Math.round(Math.max(safeInterval, 1) * safeEf * 1.3));
    nextEf = Math.min(3.0, Number((safeEf + 0.1).toFixed(4)));
  }

  return {
    repetitions: reps,
    intervalDays: interval,
    easeFactor: nextEf,
    nextDueMs: interval * 86_400_000,
  };
}

export function updateIrtTheta(theta: number, difficulty: number, isCorrect: boolean, answered: number) {
  const b = (difficulty - 3) * 0.75;
  const prob = 1 / (1 + Math.exp(-(theta - b)));
  const step = 0.85 / (1 + 0.12 * answered);
  const nextTheta = Math.max(-2.5, Math.min(2.5, Number((theta + step * ((isCorrect ? 1 : 0) - prob)).toFixed(4))));
  const nextDifficulty = Math.max(1, Math.min(5, Math.round(3 + nextTheta * 0.9)));
  return { theta: nextTheta, nextDifficulty };
}

export function diagnosePlacement(
  answers: { partNumber: number; difficulty: number; isCorrect: boolean; timeSpentSec: number }[],
  targetScore?: number | null,
): PlacementResult {
  const weighted = (xs: typeof answers) => {
    if (!xs.length) return 0;
    const max = xs.reduce((a, b) => a + Math.max(1, b.difficulty), 0);
    const got = xs.filter((x) => x.isCorrect).reduce((a, b) => a + Math.max(1, b.difficulty), 0);
    return Math.round((1000 * got) / Math.max(max, 1)) / 10;
  };
  const radar: RadarPoint[] = [1, 2, 3, 4, 5, 6, 7].map((part) => ({
    part,
    label: PART_LABELS_VI[part],
    score: weighted(answers.filter((a) => a.partNumber === part)),
  }));
  const estL = calcListening(Math.round(weighted(answers.filter((a) => a.partNumber <= 4))), 100) ?? 5;
  const estR = calcReading(Math.round(weighted(answers.filter((a) => a.partNumber >= 5))), 100) ?? 5;
  const estTotal = estL + estR;

  const sorted = [...radar].sort((a, b) => a.score - b.score || a.part - b.part);
  const topWeaknesses: Weakness[] = sorted.slice(0, 3).map((r) => ({
    part: r.part,
    label: r.label,
    reason: `Độ chính xác có trọng số đạt ${Math.round(r.score)}% ở Part ${r.part} (${r.label}) — cần ưu tiên luyện bổ trợ.`,
  }));

  const roadmap30Days = Array.from({ length: 30 }, (_, i) => {
    const day = i + 1;
    const w = topWeaknesses[i % topWeaknesses.length];
    return day % 7 === 0
      ? {
          day,
          focus: `Tổng ôn cuối tuần${targetScore ? ` (mục tiêu ${targetScore})` : ""}`,
          tasks: ["Làm 1 Mini Test 7 Part kiểm tra tiến độ", "Xem lại Sổ lỗi sai & AI Mistake Analyzer", "Ôn sạch thẻ Flashcard SRS"],
        }
      : {
          day,
          focus: `Xóa điểm mù Part ${w.part} – ${w.label}`,
          tasks: ["Hoàn thành Daily Sprint 15 phút", `Luyện 6–10 câu Part ${w.part}`, "Lưu 3–5 từ vựng ngữ cảnh vào Flashcard SRS"],
        };
  });

  return {
    estimatedListening: estL,
    estimatedReading: estR,
    estimatedTotal: estTotal,
    bandLabel: bandLabel(estTotal),
    radar,
    topWeaknesses,
    roadmap30Days,
  };
}

export async function explainMistake(params: {
  partNumber: number;
  content: string;
  options: string[];
  correctOption: string;
  chosenOption: string;
  skillTag: string;
  trapTags: string[];
  explanationBase: string;
}): Promise<AiExplanation> {
  const trapType = params.trapTags[0] || params.skillTag || "GENERAL";
  const trapNameVi = TRAP_NAMES_VI[trapType] || TRAP_NAMES_VI.GENERAL;
  const optText = (letter: string) => {
    const idx = letter ? letter.trim().toUpperCase().charCodeAt(0) - 65 : -1;
    return idx >= 0 && idx < params.options.length ? params.options[idx] : "";
  };
  const chosenText = optText(params.chosenOption);
  const correctText = optText(params.correctOption);

  // Live Gemini free-tier cascade (uses x-goog-api-key header, auto-rotates across Flash Lite models)
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  const prompt = `Chuyên gia TOEIC 990 phân tích ngắn gọn tiếng Việt. Part ${params.partNumber}. Câu: ${params.content}. Đúng: ${params.correctOption} (${correctText}). Chọn sai: ${params.chosenOption} (${chosenText}). Gợi ý: ${params.explanationBase}. Trả JSON: {trap_type,trap_name_vi,why_wrong_vi,keyword_evidence,correct_reasoning_vi,pro_tip_vi}.`;

  if (apiKey) {
    const primaryModel = process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite";
    const models = Array.from(
      new Set([primaryModel, "gemini-3.5-flash-lite", "gemini-3.1-flash-lite", "gemini-flash-lite-latest"]),
    );

    for (const model of models) {
      try {
        const r = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "x-goog-api-key": apiKey,
            },
            signal: AbortSignal.timeout(12_000),
            body: JSON.stringify({
              contents: [{ parts: [{ text: prompt }] }],
              generationConfig: { responseMimeType: "application/json", temperature: 0.2 },
            }),
          },
        );
        if (!r.ok) continue;
        const d = (await r.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
        const txt = d.candidates?.[0]?.content?.parts?.[0]?.text;
        if (txt) {
          const p = JSON.parse(txt) as Record<string, unknown>;
          return {
            trapType: String(p.trap_type || trapType),
            trapNameVi: String(p.trap_name_vi || trapNameVi),
            whyWrongVi: String(p.why_wrong_vi || ""),
            keywordEvidence: Array.isArray(p.keyword_evidence) ? p.keyword_evidence.map(String) : [],
            correctReasoningVi: String(p.correct_reasoning_vi || params.explanationBase),
            proTipVi: String(p.pro_tip_vi || ""),
            modelUsed: model,
          };
        }
      } catch { /* try next model or Groq fallback */ }
    }
  }

  // Secondary free-tier fallback: Groq (Qwen 3.8 27B) when GEMINI hits quota or is unset
  const groqKey = process.env.GROQ_API_KEY?.trim();
  if (groqKey) {
    const groqModel = process.env.GROQ_MODEL?.trim() || "qwen/qwen3.8-27b";
    try {
      const r = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${groqKey}`,
          "Content-Type": "application/json",
        },
        signal: AbortSignal.timeout(12_000),
        body: JSON.stringify({
          model: groqModel,
          messages: [{ role: "user", content: prompt }],
          response_format: { type: "json_object" },
          temperature: 0.2,
          max_tokens: 550,
        }),
      });
      if (r.ok) {
        const d = (await r.json()) as { choices?: { message?: { content?: string } }[] };
        const txt = d.choices?.[0]?.message?.content;
        if (txt) {
          const p = JSON.parse(txt) as Record<string, unknown>;
          return {
            trapType: String(p.trap_type || trapType),
            trapNameVi: String(p.trap_name_vi || trapNameVi),
            whyWrongVi: String(p.why_wrong_vi || ""),
            keywordEvidence: Array.isArray(p.keyword_evidence) ? p.keyword_evidence.map(String) : [],
            correctReasoningVi: String(p.correct_reasoning_vi || params.explanationBase),
            proTipVi: String(p.pro_tip_vi || ""),
            modelUsed: `groq:${groqModel}`,
          };
        }
      }
    } catch { /* fall through to deterministic rules */ }
  }

  const whyWrongVi = !params.chosenOption
    ? `Bạn đã bỏ trống câu Part ${params.partNumber} này. Trong phòng thi TOEIC thật không bị trừ điểm câu sai, hãy luôn chọn phương án hợp lý nhất trước khi hết giờ.`
    : `Ở Part ${params.partNumber}, phương án (${params.chosenOption}) "${chosenText}" là ${trapNameVi.toLowerCase()} được cài để gây nhiễu.`;

  return {
    trapType,
    trapNameVi,
    whyWrongVi,
    keywordEvidence: [
      correctText ? `Đáp án đúng (${params.correctOption}): ${correctText}` : "",
      chosenText ? `Phương án bẫy (${params.chosenOption}): ${chosenText}` : "",
    ].filter(Boolean),
    correctReasoningVi: `Đáp án đúng là (${params.correctOption}) "${correctText}". ${params.explanationBase}`.trim(),
    proTipVi: "Xác định từ khóa hỏi chính và loại trừ ít nhất 2 phương án lặp từ gây nhiễu trước khi chốt đáp án.",
    modelUsed: "toeicpulse-rules-v1",
  };
}

const MINI_DICT: Record<string, [string, string, string, string]> = {
  invoice: ["/ˈɪnvɔɪs/", "hóa đơn", "noun", "Thường gặp ở Part 6–7 chủ đề kế toán, thanh toán."],
  shipment: ["/ˈʃɪpmənt/", "lô hàng, việc giao hàng", "noun", "Hay đi cùng schedule, delay, warehouse."],
  reimburse: ["/ˌriːɪmˈbɜːrs/", "hoàn tiền, bồi hoàn chi phí", "verb", "Thường đi kèm travel expenses hoặc receipt."],
  postpone: ["/pəʊstˈpəʊn/", "hoãn lại", "verb", "Đồng nghĩa hay gặp: put off, reschedule, delay."],
  candidate: ["/ˈkændɪdət/", "ứng viên", "noun", "Chủ đề tuyển dụng (HR), đi cùng interview, qualified."],
  itinerary: ["/aɪˈtɪnəreri/", "lịch trình chuyến đi", "noun", "Xuất hiện nhiều trong Part 4 & Part 7 công tác."],
  quarterly: ["/ˈkwɔːrtərli/", "hằng quý", "adjective", "Thường gặp trong báo cáo tài chính quarterly report."],
  mandatory: ["/ˈmændətɔːri/", "bắt buộc", "adjective", "Paraphrase rất phổ biến: required, compulsory."],
  complimentary: ["/ˌkɑːmplɪˈmentri/", "miễn phí (tặng kèm)", "adjective", "Paraphrase hay gặp: free of charge."],
  eligible: ["/ˈelɪdʒəbl/", "đủ điều kiện", "adjective", "Luôn đi với for: eligible for a discount / refund."],
  deadline: ["/ˈdedlaɪn/", "hạn chót", "noun", "Collocation: meet a deadline, extend the deadline."],
  warehouse: ["/ˈwerhaʊs/", "nhà kho", "noun", "Chủ đề logistics và Part 1."],
  amendment: ["/əˈmendmənt/", "sự sửa đổi (hợp đồng)", "noun", "Gặp nhiều trong văn bản pháp lý, hợp đồng."],
  agenda: ["/əˈdʒendə/", "chương trình nghị sự", "noun", "Thường dùng với on the agenda."],
  budget: ["/ˈbʌdʒɪt/", "ngân sách", "noun", "Collocation: within budget, exceed the budget."],
};

export function lookupVocab(word: string): Lookup {
  const hit600 = findVocabByWord(word);
  if (hit600) {
    const topic = getTopicById(hit600.topicId);
    return {
      word: hit600.word,
      phonetic: hit600.phonetic,
      meaningVi: hit600.meaningVi,
      partOfSpeech: hit600.pos,
      exampleNoteVi: `${topic ? `[${topic.nameVi}] ` : ""}${hit600.examTip}`,
    };
  }
  const clean = word.trim().toLowerCase().replace(/[^a-z-]/g, "");
  const hit = MINI_DICT[clean];
  if (hit) {
    return { word: word.trim(), phonetic: hit[0], meaningVi: hit[1], partOfSpeech: hit[2], exampleNoteVi: hit[3] };
  }
  return {
    word: word.trim(),
    phonetic: "",
    meaningVi: `Từ vựng ngữ cảnh (${word.trim()}) — hãy bổ sung nghĩa tiếng Việt phù hợp.`,
    partOfSpeech: "vocab",
    exampleNoteVi: "Bạn có thể chỉnh sửa nghĩa trước khi lưu vào bộ thẻ SRS.",
  };
}
