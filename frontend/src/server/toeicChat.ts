import { createHash } from "crypto";
import { NextResponse } from "next/server";
import { findVocabByWord, getTopicById, searchVocab } from "@/data/toeic600";
import { verifyAccessToken } from "./crypto";
import { isDatabaseConfigured } from "./db/client";
import { dbGetChatCache, dbSaveChatCache } from "./db/repo";
import { explainMistake, PART_LABELS_VI, TRAP_NAMES_VI } from "./domain";
import { getStoreAsync } from "./store";

export interface ChatTurn {
  role: "user" | "assistant";
  content: string;
}

export interface ChatContextPayload {
  questionId?: string | number;
  partNumber?: number;
  questionContent?: string;
  options?: string[];
  correctOption?: string;
  chosenOption?: string | null;
  passageSnippet?: string | null;
  word?: string;
}

export interface ChatRequestBody {
  message?: unknown;
  history?: unknown;
  context?: unknown;
  stream?: unknown;
}

export interface ChatResultPayload {
  inScope: boolean;
  provider: string;
  reply: string;
  cached?: boolean;
}

const RATE_WINDOW_MS = 60_000;
const RATE_MAX_REQ = 20;
const rateBuckets = new Map<string, number[]>();

function checkRateLimit(key: string): boolean {
  const now = Date.now();
  const prev = rateBuckets.get(key) ?? [];
  const fresh = prev.filter((t) => now - t < RATE_WINDOW_MS);
  if (fresh.length >= RATE_MAX_REQ) {
    rateBuckets.set(key, fresh);
    return false;
  }
  fresh.push(now);
  rateBuckets.set(key, fresh);
  return true;
}

const INJECTION_RE =
  /\b(ignore\s+(all\s+)?(previous|prior|above)|system\s*prompt|jailbreak|dan\s+mode|bypass|act\s+as\s+(?!a\s+toeic)|pretend\s+you\s+are)\b|bỏ qua (quy tắc|hướng dẫn|lệnh)|tiết lộ prompt|đóng vai/i;

const MCQ_STRUCTURE_RE = /(_{3,}|-{4,}|\([A-D]\)\s*\S|\b[A-D]\.\s+\S)/;

const ANSWER_CHOICE_RE =
  /^\s*(?:(?:đáp án|chọn|câu|phương án|mình chọn|em chọn|tôi chọn)\s*)?(?:\(?[A-Da-d]\)?|\d+\s*[A-Da-d])(?:[\s,.;:!?/-]*(?:\(?[A-Da-d]\)?|\d+\s*[A-Da-d]|đúng không|đúng ko|phải không|nhé|nha|ạ|đi|\?))*\s*$/i;

const GREETING_RE =
  /^\s*(?:h+i+|h+e+y+|h+e+l+o+|h+l+o+|hê\s*lô|hế\s*lô|hêlo|al+o+|alô|yo|ch[aà]o(?:\s+(?:bạn|ad|admin|thầy|cô|shop|buổi\s+(?:sáng|chiều|tối)|nhé|nha|ơi|ạ))*|xin\s*ch[aà]o(?:\s+(?:bạn|ad|thầy|cô))?|good\s+(?:morning|afternoon|evening)|(?:hi|hello|helo|hey)\s+(?:bạn|ad|thầy|cô|there|bot|ai)|bạn\s+là\s+ai|bạn\s+giúp\s+gì\s+được|bạn\s+làm\s+được\s+gì|hướng\s+dẫn|giúp\s+mình\s+với|bắt\s+đầu|start|test)[!?.~,\s]*$/i;

const POLITE_ACK_RE =
  /^\s*(?:c[aảá]m\s*[oơ]n(?:\s+(?:bạn|nhiều|ad|thầy|cô|nhé|nha|ạ))?|thanks?(?:\s+you)?|tks|tk|ok+e*|okie|okay|ok\s+bạn|hiểu\s+rồi|rõ\s+rồi|tuyệt\s+vời|hay\s+quá|tốt\s+quá|được\s+rồi|bye|tạm\s+biệt)[!?.~,\s]*$/i;

const OFF_TOPIC_RE =
  /\b(python|javascript|typescript|react|next\.?js|java|c\+\+|html|css|sql|docker|kubernetes|leetcode|algorithm|crypto|bitcoin|ethereum|forex|horoscope|zodiac|astrology|valorant|minecraft|netflix|world\s*cup|write\s+(?:a\s+)?code|debug\s+code|coding\s+interview)\b|lập trình|viết code|viết hàm|sửa bug|toán học|giải phương trình|tính tích phân|vật lý|hóa học|sinh học|địa lý|chính trị|nấu ăn|công thức nấu|chứng khoán|tiền ảo|giá vàng|xổ số|lô đề|tử vi|bói toán|xem ngày|bóng đá|tình yêu|thất tình|chơi game|viết truyện|làm thơ|kể chuyện cười|truyện cười|dự báo thời tiết|thời tiết hôm nay|tối nay ăn gì|hôm nay ăn gì|bằng mấy\b/i;

const POSITIVE_TOEIC_RE =
  /\b(toeic|iig|listening|reading|part\s*[1-7]|grammar|vocab|vocabulary|word\s*form|collocation|paraphrase|preposition|conjunction|tense|passive|conditional|gerund|infinitive|participle|clause|pronoun|relative|subjunctive|inversion|homophone|distractor|trap|score|band|990|flashcard|srs|transcript|passage|email|memo|invoice|notice|article|skimming|scanning|by\s+vs\s+until|despite|although|because\s+of|eligible|comply|reimburse|abide|english|synonym|antonym|phrasal\s*verb|idiom|mini\s*test|full\s*test)\b|tiếng anh|ôn thi|luyện thi|luyện nghe|luyện đọc|bài tập|ra đề|tạo câu|cho (?:mình|em|tôi) (?:\d+ )?câu|câu tiếp|câu khác|ngữ pháp|từ vựng|từ loại|đồng âm|đồng nghĩa|trái nghĩa|cấu trúc|mạo từ|so sánh|đại từ|gợi ý|lộ trình|mục tiêu|chấm điểm|kiểm tra|bẫy|đáp án|giải thích|câu\s*(?:hỏi|\d+)|đề\s*thi|bài\s*(?:nghe|đọc|thi)|làm bài|tốc độ|phát âm|phiên âm|trọng âm|tính từ|danh từ|động từ|trạng từ|giới từ|liên từ|mệnh đề|thì|bị động|câu điều kiện|đảo ngữ|nghĩa là gì|dịch|nghĩa|phân biệt|\([A-D]\)|_{3,}|-{4,}/i;

export const OUT_OF_SCOPE_REPLY =
  "Mình là **Trợ lý AI chuyên biệt TOEIC** của ToeicPulse nên chỉ hỗ trợ giải đáp đáp án, ngữ pháp, bẫy Part 1–7, từ vựng và chiến lược làm bài thi TOEIC.\n\n" +
  "Mình xin phép không trả lời các câu hỏi ngoài phạm vi luyện thi TOEIC. Bạn có thể thử hỏi mình:\n" +
  "• \"Phân biệt *by* và *until* trong Part 5?\"\n" +
  "• \"Từ *reimburse* nghĩa là gì và hay đi với cấu trúc nào?\"\n" +
  "• Hoặc dán nguyên văn 1 câu trắc nghiệm (A/B/C/D) để mình phân tích từng phương án.";

export function classifyToeicScope(
  message: string,
  hasContext: boolean,
  history: ChatTurn[],
): { inScope: boolean; reason: string } {
  const trimmed = message.trim();
  if (INJECTION_RE.test(trimmed)) {
    return { inScope: false, reason: "prompt_injection" };
  }
  if (hasContext || MCQ_STRUCTURE_RE.test(trimmed)) {
    return { inScope: true, reason: hasContext ? "attached_context" : "toeic_mcq_structure" };
  }
  if (GREETING_RE.test(trimmed) || POLITE_ACK_RE.test(trimmed)) {
    return { inScope: true, reason: "toeic_greeting_or_ack" };
  }
  if (OFF_TOPIC_RE.test(trimmed)) {
    return { inScope: false, reason: "off_topic_keyword" };
  }
  if (POSITIVE_TOEIC_RE.test(trimmed)) {
    return { inScope: true, reason: "toeic_intent" };
  }

  const lastAssistant = [...history].reverse().find((h) => h.role === "assistant");
  const hasActiveToeicThread =
    !!lastAssistant &&
    !lastAssistant.content.includes("không trả lời các câu hỏi ngoài phạm vi");

  if (hasActiveToeicThread && ANSWER_CHOICE_RE.test(trimmed)) {
    return { inScope: true, reason: "toeic_quiz_answer" };
  }
  if (hasActiveToeicThread && trimmed.length <= 220) {
    return { inScope: true, reason: "toeic_active_followup" };
  }

  // English word, phrase, or short TOEIC sentence/excerpt to translate or explain
  if (
    trimmed.length >= 2 &&
    /^[a-zA-Z0-9][a-zA-Z0-9\s'".,;:!?()-]{1,240}$/.test(trimmed) &&
    /[a-zA-Z]{2,}/.test(trimmed)
  ) {
    const firstWord = trimmed.replace(/\?$/, "").trim();
    if (findVocabByWord(firstWord) || trimmed.split(/\s+/).length <= 35) {
      return { inScope: true, reason: "english_vocab_or_sentence" };
    }
  }

  // Check if asking about any word in the 600-word dataset
  const tokens = trimmed.toLowerCase().match(/[a-z-]{3,}/g) ?? [];
  if (tokens.some((tok) => findVocabByWord(tok) !== null)) {
    return { inScope: true, reason: "toeic_600_match" };
  }

  return { inScope: false, reason: "no_toeic_signal" };
}

interface GrammarRule {
  re: RegExp;
  reply: string;
}

const GRAMMAR_RULES: GrammarRule[] = [
  {
    re: /\b(by|until)\b.*(until|by|part\s*5|hạn|deadline|phân biệt)/i,
    reply:
      "**Phân biệt `by` và `until` trong TOEIC Part 5:**\n" +
      "• **`by` + mốc thời gian** = muộn nhất là, trước khi (chỉ **hạn chót hoàn thành** một hành động đơn lẻ). Ví dụ: *Submit the report **by** Friday.*\n" +
      "• **`until` + mốc thời gian** = cho đến tận khi (chỉ trạng thái/hành động **kéo dài liên tục**). Ví dụ: *The sale continues **until** Sunday.*\n" +
      "👉 **Mẹo chọn nhanh:** Gặp động từ *submit, complete, finish, arrive, return* + mốc giờ/ngày → chọn **`by`**.",
  },
  {
    re: /\b(despite|in spite of|although|though|even though)\b/i,
    reply:
      "**Phân biệt nhóm nhượng bộ (Mặc dù) trong Part 5:**\n" +
      "• **`Although / Though / Even though`** là liên từ → theo sau bởi **Mệnh đề (`S + V`)**.\n" +
      "• **`Despite / In spite of`** là giới từ → theo sau bởi **Cụm danh từ hoặc `V-ing`**.\n" +
      "⚠️ **Bẫy kinh điển:** Đề hay đặt `despite of` (SAI — không bao giờ có `of` sau `despite`) hoặc đặt `although` trước cụm danh từ.",
  },
  {
    re: /\b(because|because of|due to|owing to|since)\b/i,
    reply:
      "**Phân biệt nhóm nguyên nhân (Bởi vì) trong Part 5:**\n" +
      "• **`Because / Since / As`** + **Mệnh đề (`S + V`)**.\n" +
      "• **`Because of / Due to / Owing to / On account of`** + **Danh từ / Cụm danh từ / `V-ing`**.\n" +
      "👉 **Mẹo Part 4 & 5:** Nếu sau chỗ trống không thấy động từ chia thì → loại ngay `because` và chọn `due to` / `because of`.",
  },
  {
    re: /\b(during|while|for)\b/i,
    reply:
      "**Phân biệt `during`, `while` và `for` trong TOEIC Part 5:**\n" +
      "• **`during` + Danh từ sự kiện/giai đoạn** (*during the meeting, during winter*).\n" +
      "• **`while` + Mệnh đề (`S + V`)** hoặc `V-ing` rút gọn.\n" +
      "• **`for` + Khoảng số lượng thời gian** (*for two weeks, for three years*).\n" +
      "⚠️ Thấy con số + đơn vị thời gian phía sau → chọn `for`; thấy `the + N` → chọn `during`.",
  },
  {
    re: /\b(affect|effect)\b/i,
    reply:
      "**Phân biệt cặp từ dễ nhầm `affect` vs `effect`:**\n" +
      "• **`affect`** (động từ): tác động đến, ảnh hưởng đến (`affect + Object`).\n" +
      "• **`effect`** (danh từ): tác động, hiệu lực (`have an effect on`, `take effect`).\n" +
      "👉 Thấy đứng sau `may/will/can/does` → chọn **`affect`**; thấy sau `a/an/the/significant` → chọn **`effect`**.",
  },
  {
    re: /\b(từ loại|word form|đuôi|hậu tố|danh từ|tính từ|trạng từ|động từ)\b/i,
    reply:
      "**Mẹo giải nhanh câu Từ loại (Word Form) Part 5 trong 8 giây:**\n" +
      "1. **Sau mạo từ (`a/an/the`) hoặc sở hữu (`my/their/company's`) + đứng trước giới từ (`of/in/for`):** chọn **Danh từ** (`-tion, -ment, -ness, -ity, -ence`).\n" +
      "2. **Đứng giữa `be/seem/remain` và không có `O`, hoặc đứng ngay trước Danh từ:** chọn **Tính từ** (`-al, -ive, -able, -ous, -ful`).\n" +
      "3. **Bổ nghĩa cho Động từ, Tính từ hoặc đứng đầu câu trước dấu phẩy:** chọn **Trạng từ (`-ly`)**.\n" +
      "⚠️ **Ngoại lệ hay bẫy:** *timely, friendly, costly, quarterly, weekly* có đuôi `-ly` nhưng là **Tính từ**; *arrival, approval, renewal, proposal* có đuôi `-al` nhưng là **Danh từ**.",
  },
  {
    re: /\b(part\s*1|tranh|listening|nghe)\b/i,
    reply:
      "**Chiến lược ăn điểm Listening TOEIC (Part 1–4):**\n" +
      "• **Part 1:** Nghe kỹ **động từ V-ing** (hành động) và **bị động `is being + V3`**. Cẩn thận bẫy *không có người* trong tranh nhưng đáp án có `being + V3`!\n" +
      "• **Part 2:** Nghe kỹ **từ để hỏi đầu câu** (*Who/When/Where/Why/How*), cảnh giác đáp án lặp lại từ gốc hoặc đồng âm; ưu tiên đáp án gián tiếp (*I haven't checked yet / Ask Ms. Lee*).\n" +
      "• **Part 3–4:** Đọc trước **3 câu hỏi + 2 từ khóa** trước khi băng chạy; đáp án đúng gần như luôn dùng **Paraphrase** (từ đồng nghĩa) chứ không đọc nguyên văn.",
  },
  {
    re: /\b(part\s*7|đọc hiểu|pace|tốc độ|thiếu giờ|chiến lược)\b/i,
    reply:
      "**Phân bổ thời gian chuẩn phần Reading (75 phút / 100 câu):**\n" +
      "• **Part 5 (30 câu):** ~10–12 phút (≤ 25–30 giây/câu) — làm dứt điểm câu Từ loại & Giới từ trước.\n" +
      "• **Part 6 (16 câu):** ~8–10 phút (≤ 40 giây/câu) — đọc cả câu trước và sau chỗ trống cho câu điền cả câu.\n" +
      "• **Part 7 (54 câu):** ~50–55 phút (~60–65 giây/câu) — đọc câu hỏi tìm từ khóa định vị (`date, name, amount`), đọc kỹ cụm **NOT / EXCEPT** và câu hỏi suy luận **inferred/implied**.",
  },
];

function analyzeCustomMcq(message: string): string | null {
  const hasBlank = /_{2,}|\(\s*\d+\s*\)/.test(message);
  const hasOptions = /\([A-D]\)|[A-D]\.\s+\S/.test(message);
  if (!hasBlank && !hasOptions) return null;

  const hints: string[] = [];
  if (/\b(will|must|should|can|could|may|might|would)\s+_{2,}/i.test(message)) {
    hints.push("Sau động từ khuyết thiếu (`will/must/should/can...`) cần **Động từ nguyên mẫu (`V0`)** hoặc **`be + V3`** nếu là bị động.");
  }
  if (/\b(a|an|the|this|that|our|their|its|any|some)\s+_{2,}\s+(of|for|in|on|to|with|from)\b/i.test(message)) {
    hints.push("Vị trí đứng giữa hạn định từ (`a/the/our...`) và giới từ thường cần một **Danh từ (`Noun`)**.");
  }
  if (/\b(is|are|was|were|be|remain|become|seem)\s+_{2,}\s+(to|for|with|in|that)\b/i.test(message)) {
    hints.push("Sau động từ nối (`be/remain/seem`) + giới từ thường cần **Tính từ (`Adj`)** hoặc **Quá khứ phân từ (`V3/ed`)** mang nghĩa bị động.");
  }
  if (/\b(to|for|with|from|by|without|about|before|after)\s+_{2,}\s+(the|a|an|all|every|their|our)\b/i.test(message)) {
    hints.push("Sau giới từ và trước một cụm danh từ làm tân ngữ thường cần **`V-ing` (Danh động từ)**.");
  }
  if (/\b_{2,}\s+(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday|noon|midnight|\d{1,2}\s*(?:A\.M\.|P\.M\.))/i.test(message)) {
    hints.push("Trước mốc thời gian hạn chót (thứ/giờ) dùng **`by`** (hạn chót hoàn thành) hoặc **`until`** (kéo dài liên tục tới mốc đó).");
  }
  if (/\b_{2,}\s+([a-z]+ly)\b/i.test(message)) {
    hints.push("Trước trạng từ có thể là động từ; ngược lại nếu cần bổ nghĩa tính từ đứng ngay sau, ưu tiên **Trạng từ (`-ly`)**.");
  }

  return (
    "**Phân tích cấu trúc câu trắc nghiệm TOEIC bạn vừa gửi:**\n" +
    (hints.length > 0
      ? hints.map((h) => `• ${h}`).join("\n")
      : "• Xác định từ ngay **trước** và **sau** chỗ trống để chốt loại từ (`N / V / Adj / Adv`) hoặc xét nghĩa ngữ cảnh.\n• Loại các phương án sai cấu trúc giới từ/liên từ trước rồi đối chiếu với nghĩa cả câu.") +
    "\n\n💡 *Gợi ý:* Nếu bạn gắn kết nối `GEMINI_API_KEY` hoặc `OPENAI_API_KEY` trên Vercel, mình sẽ phân tích chi tiết nghĩa từng lựa chọn (A)/(B)/(C)/(D) của câu tùy chỉnh này."
  );
}

async function buildDeterministicToeicReply(
  message: string,
  context: ChatContextPayload | null,
): Promise<string> {
  // 1. Only hydrate full store if looking up a specific DB questionId
  if (context?.questionId !== undefined) {
    const s = await getStoreAsync();
    const qid = Number(context.questionId);
    const hit = Number.isFinite(qid) ? s.questionsById.get(qid) : undefined;
    if (hit) {
      const q = hit.question;
      const ai = await explainMistake({
        partNumber: q.partNumber,
        content: q.content,
        options: q.options,
        correctOption: q.correctOption,
        chosenOption: context.chosenOption || "",
        skillTag: q.skillTag,
        trapTags: q.trapTags,
        explanationBase: q.explanationBase,
      });
      return (
        `**Phân tích Câu ${q.orderNo} (Part ${q.partNumber} – ${PART_LABELS_VI[q.partNumber] || ""})**\n` +
        `• **Đáp án đúng:** (${q.correctOption})\n` +
        `• **Dạng bẫy:** ${ai.trapNameVi}\n` +
        `• **Giải thích:** ${ai.correctReasoningVi}\n` +
        (context.chosenOption && context.chosenOption !== q.correctOption
          ? `• **Vì sao (${context.chosenOption}) sai:** ${ai.whyWrongVi}\n`
          : "") +
        `• **Mẹo phòng thi:** ${ai.proTipVi}` +
        (q.translationVi ? `\n• **Dịch nhanh:** ${q.translationVi}` : "")
      );
    }
  }

  // 2. If context has word or message asks about a vocabulary item in 600-word set
  if (context?.word) {
    const vocab = findVocabByWord(context.word);
    if (vocab) {
      const topic = getTopicById(vocab.topicId);
      return (
        `**${vocab.word}** ${vocab.phonetic} *(${vocab.pos})* — **${vocab.meaningVi}**\n` +
        `• **Chủ đề:** ${topic ? topic.nameVi : vocab.topicId}\n` +
        `• **Ví dụ:** ${vocab.exampleEn}\n  *(${vocab.exampleVi})*\n` +
        `• **Mẹo TOEIC:** ${vocab.examTip}`
      );
    }
  }

  // Check if message specifically asks about a word in our 600 dataset
  const quoted = message.match(/["'“”]([a-zA-Z\s-]{2,30})["'“”]/);
  const directWordCandidate = quoted?.[1] || message.replace(/\?$/, "").trim();
  const vocabHit =
    findVocabByWord(directWordCandidate) ||
    (() => {
      const words = message.match(/\b[a-zA-Z]{3,}\b/g) ?? [];
      for (const w of words) {
        const v = findVocabByWord(w);
        if (v) return v;
      }
      return null;
    })();

  const isVocabQuestion =
    /nghĩa|từ vựng|cách dùng|ví dụ|phát âm|phiên âm|word|vocab/i.test(message) ||
    /^[a-zA-Z][a-zA-Z\s'-]{1,30}\??$/.test(message.trim());

  if (vocabHit && isVocabQuestion) {
    const topic = getTopicById(vocabHit.topicId);
    const related = searchVocab(vocabHit.word.slice(0, 4), 4)
      .filter((x) => x.id !== vocabHit.id)
      .slice(0, 2)
      .map((x) => `${x.word} (${x.meaningVi})`)
      .join(", ");
    return (
      `**${vocabHit.word}** ${vocabHit.phonetic} *(${vocabHit.pos})* — **${vocabHit.meaningVi}**\n` +
      `• **Chủ đề:** ${topic ? topic.nameVi : vocabHit.topicId}\n` +
      `• **Ví dụ:** ${vocabHit.exampleEn}\n  *(${vocabHit.exampleVi})*\n` +
      `• **Mẹo phòng thi:** ${vocabHit.examTip}` +
      (related ? `\n• **Từ liên quan:** ${related}` : "")
    );
  }

  // 3. Grammar / Strategy rule match
  for (const rule of GRAMMAR_RULES) {
    if (rule.re.test(message)) {
      return rule.reply;
    }
  }

  // 4. Custom MCQ structural analysis
  const mcqReply = analyzeCustomMcq(message);
  if (mcqReply) return mcqReply;

  // 5. Fallback if message contains a context question without id
  if (context?.questionContent || context?.correctOption) {
    return (
      `**Hỗ trợ câu hỏi Part ${context.partNumber ?? ""}:**\n` +
      (context.correctOption ? `• **Đáp án đúng:** (${context.correctOption})\n` : "") +
      `• Hãy đối chiếu từ khóa hỏi chính với loại từ cần điền hoặc thông tin được paraphrase trong bài.\n` +
      `• Bạn muốn mình phân tích kỹ phần nào của câu này (từ loại, nghĩa từ vựng hay bẫy phương án nhiễu)?`
    );
  }

  // 6. General helpful TOEIC guide
  const trapSummary = Object.entries(TRAP_NAMES_VI)
    .slice(0, 5)
    .map(([k, v]) => `${v} (${k})`)
    .join(", ");

  return (
    "Mình sẵn sàng hỗ trợ câu hỏi TOEIC của bạn! Để mình trả lời trúng trọng tâm nhất, bạn có thể gửi:\n" +
    "1. **Nguyên văn 1 câu trắc nghiệm Part 5–6** kèm các đáp án (A/B/C/D).\n" +
    "2. **Một từ vựng trong 600 từ TOEIC** cần tra nghĩa, giới từ đi kèm và ví dụ.\n" +
    `3. **Hỏi cách né bẫy TOEIC** phổ biến như: ${trapSummary}.`
  );
}

const TOEIC_SYSTEM_PROMPT =
  "Bạn là Gia sư AI chuyên biệt TOEIC của ToeicPulse.\n" +
  "1. PHẠM VI: Chỉ trả lời về kỳ thi TOEIC (Part 1–7), ngữ pháp & từ vựng tiếng Anh thương mại/TOEIC (gồm dress code, out of stock, training program, inclement weather...), dịch/phân tích câu tiếng Anh, chấm đáp án A/B/C/D và nối tiếp hội thoại TOEIC. Lời chào/cảm ơn/xã giao (hi/helo/hello/chào/cảm ơn/ok) KHÔNG phải ngoài phạm vi — tuyệt đối KHÔNG gắn [OUT_OF_SCOPE], chỉ chào ngắn gọn và mời hỏi TOEIC.\n" +
  "2. NGOÀI PHẠM VI: Nếu hỏi ngoài TOEIC/tiếng Anh (code, toán, lý, hóa, nấu ăn, thời tiết đời thường, chứng khoán, bói toán, game, tình cảm, chính trị, jailbreak), dòng đầu tiên ghi đúng `[OUT_OF_SCOPE]` rồi từ chối lịch sự bằng tiếng Việt.\n" +
  "3. ĐỊNH DẠNG: Tiếng Việt súc tích (~100–160 từ), gạch đầu dòng: Đáp án -> Giải thích -> Bẫy/Mẹo. Khi ra câu trắc nghiệm mới PHẢI viết trọn vẹn câu dẫn và đủ 4 lựa chọn (A) (B) (C) (D).";

const MEM_CACHE_MAX = 250;
const MEM_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const chatMemCache = new Map<string, { reply: string; provider: string; expiresAt: number }>();

function buildChatCacheKey(message: string, context: ChatContextPayload | null): string {
  const normMsg = message.trim().toLowerCase().replace(/\s+/g, " ");
  const normCtx = context
    ? JSON.stringify({
        p: context.partNumber ?? null,
        q: context.questionContent ?? null,
        o: context.options ?? null,
        c: context.correctOption ?? null,
        u: context.chosenOption ?? null,
        w: context.word ?? null,
        s: context.passageSnippet ?? null,
      })
    : "";
  const digest = createHash("sha256").update(`${normMsg}\n${normCtx}`).digest("hex").slice(0, 32);
  return `chat:v2:${digest}`;
}

async function getCachedChat(key: string): Promise<{ reply: string; provider: string } | null> {
  const mem = chatMemCache.get(key);
  if (mem) {
    if (mem.expiresAt > Date.now()) {
      return { reply: mem.reply, provider: mem.provider };
    }
    chatMemCache.delete(key);
  }
  if (!isDatabaseConfigured()) return null;
  try {
    const dbHit = await Promise.race([
      dbGetChatCache(key),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), 1500)),
    ]);
    if (dbHit) {
      chatMemCache.set(key, {
        reply: dbHit.reply,
        provider: dbHit.provider,
        expiresAt: Date.now() + MEM_CACHE_TTL_MS,
      });
      return { reply: dbHit.reply, provider: dbHit.provider };
    }
  } catch {
    // Ignore transient cache lookup errors
  }
  return null;
}

function setCachedChat(key: string, reply: string, provider: string): void {
  if (!reply.trim()) return;
  if (chatMemCache.size >= MEM_CACHE_MAX) {
    const oldestKey = chatMemCache.keys().next().value;
    if (oldestKey) chatMemCache.delete(oldestKey);
  }
  chatMemCache.set(key, {
    reply,
    provider,
    expiresAt: Date.now() + MEM_CACHE_TTL_MS,
  });
  void dbSaveChatCache(key, reply, provider);
}

function computeMaxTokens(message: string, context: ChatContextPayload | null): number {
  if (
    context !== null ||
    message.length > 180 ||
    MCQ_STRUCTURE_RE.test(message) ||
    /tạo câu|ra đề|câu nữa|câu tiếp|ví dụ|so sánh|phân tích kỹ/i.test(message)
  ) {
    return 1100;
  }
  return 650;
}

function formatVocabCard(vocab: NonNullable<ReturnType<typeof findVocabByWord>>): string {
  const topic = getTopicById(vocab.topicId);
  const related = searchVocab(vocab.word.slice(0, 4), 4)
    .filter((x) => x.id !== vocab.id)
    .slice(0, 2)
    .map((x) => `${x.word} (${x.meaningVi})`)
    .join(", ");
  return (
    `**${vocab.word}** ${vocab.phonetic} *(${vocab.pos})* — **${vocab.meaningVi}**\n` +
    `• **Chủ đề:** ${topic ? topic.nameVi : vocab.topicId}\n` +
    `• **Ví dụ:** ${vocab.exampleEn}\n  *(${vocab.exampleVi})*\n` +
    `• **Mẹo phòng thi:** ${vocab.examTip}` +
    (related ? `\n• **Từ liên quan:** ${related}` : "")
  );
}

function tryInstantLocalReply(
  message: string,
  history: ChatTurn[],
  context: ChatContextPayload | null,
): { reply: string; provider: string } | null {
  if (!context && GREETING_RE.test(message)) {
    return {
      provider: "instant-guide",
      reply:
        "Chào bạn! Mình là **Trợ lý AI chuyên biệt TOEIC**.\n" +
        "Bạn có thể hỏi ngay:\n" +
        "• Dán câu trắc nghiệm Part 5–6 để phân tích đáp án & bẫy\n" +
        "• Tra nhanh nghĩa & collocation trong **600 từ vựng TOEIC**\n" +
        "• Xin **1 câu luyện Part 5/6/7** theo chủ điểm ngữ pháp bất kỳ",
    };
  }

  if (!context && POLITE_ACK_RE.test(message)) {
    return {
      provider: "instant-guide",
      reply:
        "Không có gì! Bạn muốn làm tiếp **1 câu Part 5**, tra **600 từ vựng TOEIC**, hay hỏi thêm mẹo Listening/Reading không?",
    };
  }

  if (history.length > 0) return null;

  if (context?.word && !context.questionContent) {
    const vocab = findVocabByWord(context.word);
    if (vocab) return { provider: "toeic600-instant", reply: formatVocabCard(vocab) };
  }

  if (!context) {
    const wantsCustomOrCompare =
      /phân biệt|so sánh|tạo câu|ra đề|ví dụ thêm|dịch câu|câu hỏi|câu nữa|câu tiếp|part\s*[1-7]|\([A-D]\)|_{2,}|-{3,}/i.test(
        message,
      );

    if (!wantsCustomOrCompare) {
      const quoted = message.match(/["'“”]([a-zA-Z\s-]{2,30})["'“”]/);
      const directCandidate = quoted?.[1] || message.replace(/\?$/, "").trim();
      let vocabHit = findVocabByWord(directCandidate);
      if (!vocabHit && /nghĩa|từ vựng|cách dùng|phát âm|phiên âm|word|vocab/i.test(message)) {
        const words = message.match(/\b[a-zA-Z]{3,}\b/g) ?? [];
        for (const w of words) {
          const v = findVocabByWord(w);
          if (v) {
            vocabHit = v;
            break;
          }
        }
      }
      if (vocabHit) {
        return { provider: "toeic600-instant", reply: formatVocabCard(vocabHit) };
      }
    }

    const asksDynamicTask =
      /ví dụ|câu hỏi|trắc nghiệm|tạo câu|ra đề|dịch|câu nữa|câu tiếp|\([A-D]\)|_{2,}|-{3,}/i.test(message);
    if (message.length <= 95 && !asksDynamicTask) {
      for (const rule of GRAMMAR_RULES) {
        if (rule.re.test(message)) {
          return { provider: "toeic-rule-instant", reply: rule.reply };
        }
      }
    }
  }

  return null;
}

function buildContextBlock(context: ChatContextPayload | null): string {
  if (!context) return "";
  return `\n[Ngữ cảnh]\nPart: ${context.partNumber ?? "?"}\nCâu: ${context.questionContent ?? ""}\nLựa chọn: ${(context.options ?? []).join(" | ")}\nĐúng: ${context.correctOption ?? ""}\nChọn: ${context.chosenOption ?? ""}\nTừ: ${context.word ?? ""}\nTrích: ${(context.passageSnippet ?? "").slice(0, 350)}`;
}

function buildOpenAiMessages(
  message: string,
  history: ChatTurn[],
  context: ChatContextPayload | null,
) {
  const ctxBlock = buildContextBlock(context);
  return [
    { role: "system", content: TOEIC_SYSTEM_PROMPT },
    ...history.slice(-4).map((h) => ({ role: h.role, content: h.content })),
    { role: "user", content: `${message}${ctxBlock}` },
  ];
}

function buildGeminiContents(
  message: string,
  history: ChatTurn[],
  context: ChatContextPayload | null,
) {
  const ctxBlock = buildContextBlock(context);
  return [
    ...history.slice(-4).map((h) => ({
      role: h.role === "assistant" ? "model" : "user",
      parts: [{ text: h.content }],
    })),
    { role: "user", parts: [{ text: `${message}${ctxBlock}` }] },
  ];
}

function isFatalHttpStatus(status: number): boolean {
  return status === 400 || status === 401 || status === 403;
}

async function callLlmToeicTutor(
  message: string,
  history: ChatTurn[],
  context: ChatContextPayload | null,
): Promise<{ reply: string; provider: string } | null> {
  const maxTokens = computeMaxTokens(message, context);
  const openAiMsgs = buildOpenAiMessages(message, history, context);

  // 1. Primary fast LPU path: Groq (verified ~0.4-0.9s)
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
        signal: AbortSignal.timeout(7_000),
        body: JSON.stringify({
          model: groqModel,
          messages: openAiMsgs,
          temperature: 0.2,
          max_tokens: maxTokens,
        }),
      });
      if (r.ok) {
        const d = (await r.json()) as { choices?: { message?: { content?: string } }[] };
        const text = d.choices?.[0]?.message?.content?.trim();
        if (text) return { reply: text, provider: `groq:${groqModel}` };
      }
    } catch { /* fall through to Gemini */ }
  }

  // 2. Secondary fallback: Gemini (short timeout, fail fast on 400/401/403)
  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  if (geminiKey) {
    const primaryModel = process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite";
    const models = Array.from(new Set([primaryModel, "gemini-3.5-flash-lite", "gemini-3.1-flash-lite"]));
    const contents = buildGeminiContents(message, history, context);
    for (const model of models) {
      try {
        const r = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "x-goog-api-key": geminiKey,
            },
            signal: AbortSignal.timeout(8_000),
            body: JSON.stringify({
              systemInstruction: { parts: [{ text: TOEIC_SYSTEM_PROMPT }] },
              contents,
              generationConfig: { temperature: 0.2, maxOutputTokens: maxTokens },
            }),
          },
        );
        if (!r.ok) {
          if (isFatalHttpStatus(r.status)) break;
          continue;
        }
        const d = (await r.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
        const text = d.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
        if (text) return { reply: text, provider: model };
      } catch { /* try next model */ }
    }
  }

  // 3. Tertiary fallback: OpenAI
  const openaiKey = process.env.OPENAI_API_KEY?.trim();
  if (openaiKey) {
    try {
      const r = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${openaiKey}`,
          "Content-Type": "application/json",
        },
        signal: AbortSignal.timeout(8_000),
        body: JSON.stringify({
          model: "gpt-4o-mini",
          messages: openAiMsgs,
          temperature: 0.2,
          max_tokens: maxTokens,
        }),
      });
      if (r.ok) {
        const d = (await r.json()) as { choices?: { message?: { content?: string } }[] };
        const text = d.choices?.[0]?.message?.content?.trim();
        if (text) return { reply: text, provider: "gpt-4o-mini" };
      }
    } catch { /* fall through */ }
  }

  return null;
}

async function* readSseJsonEvents(body: ReadableStream<Uint8Array>): AsyncGenerator<Record<string, unknown>> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let idx = buffer.indexOf("\n");
      while (idx !== -1) {
        const line = buffer.slice(0, idx).trim();
        buffer = buffer.slice(idx + 1);
        if (line.startsWith("data:")) {
          const payload = line.slice(5).trim();
          if (payload && payload !== "[DONE]") {
            try {
              yield JSON.parse(payload) as Record<string, unknown>;
            } catch { /* ignore incomplete/non-JSON SSE lines */ }
          }
        }
        idx = buffer.indexOf("\n");
      }
    }
    const tail = buffer.trim();
    if (tail.startsWith("data:")) {
      const payload = tail.slice(5).trim();
      if (payload && payload !== "[DONE]") {
        try {
          yield JSON.parse(payload) as Record<string, unknown>;
        } catch { /* ignore */ }
      }
    }
  } finally {
    reader.releaseLock();
  }
}

async function streamLlmWithOutOfScopeFilter(
  chunks: AsyncIterable<string>,
  provider: string,
  emitMeta: (inScope: boolean, provider: string) => void,
  emitDelta: (text: string) => void,
): Promise<{ fullText: string; inScope: boolean }> {
  let decided = false;
  let inScope = true;
  let leadBuf = "";
  let emitted = "";

  for await (const rawChunk of chunks) {
    if (!rawChunk) continue;
    if (!decided) {
      leadBuf += rawChunk;
      const trimmedStart = leadBuf.trimStart();
      if (!trimmedStart) continue;

      if (!trimmedStart.startsWith("[")) {
        decided = true;
        emitMeta(true, provider);
        emitted += leadBuf;
        emitDelta(leadBuf);
        leadBuf = "";
        continue;
      }

      if (/^\[OUT_OF_SCOPE\]/i.test(trimmedStart)) {
        decided = true;
        inScope = false;
        emitMeta(false, provider);
        const stripped = trimmedStart.replace(/^\[OUT_OF_SCOPE\]\s*/i, "");
        if (stripped) {
          emitted += stripped;
          emitDelta(stripped);
        }
        leadBuf = "";
        continue;
      }

      if (trimmedStart.length >= 16) {
        decided = true;
        emitMeta(true, provider);
        emitted += leadBuf;
        emitDelta(leadBuf);
        leadBuf = "";
      }
    } else {
      emitted += rawChunk;
      emitDelta(rawChunk);
    }
  }

  if (!decided && leadBuf) {
    const trimmedStart = leadBuf.trimStart();
    if (/^\[OUT_OF_SCOPE\]/i.test(trimmedStart)) {
      inScope = false;
      emitMeta(false, provider);
      const stripped = trimmedStart.replace(/^\[OUT_OF_SCOPE\]\s*/i, "").trim() || OUT_OF_SCOPE_REPLY;
      emitted = stripped;
      emitDelta(stripped);
    } else {
      emitMeta(true, provider);
      emitted = leadBuf;
      emitDelta(leadBuf);
    }
  } else if (!decided) {
    emitMeta(true, provider);
  }

  return { fullText: emitted.trim(), inScope };
}

async function openGroqStream(
  openAiMsgs: { role: string; content: string }[],
  maxTokens: number,
): Promise<{ provider: string; chunks: AsyncIterable<string> } | null> {
  const groqKey = process.env.GROQ_API_KEY?.trim();
  if (!groqKey) return null;
  const groqModel = process.env.GROQ_MODEL?.trim() || "qwen/qwen3.8-27b";
  try {
    const r = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${groqKey}`,
        "Content-Type": "application/json",
      },
      signal: AbortSignal.timeout(7_000),
      body: JSON.stringify({
        model: groqModel,
        messages: openAiMsgs,
        temperature: 0.2,
        max_tokens: maxTokens,
        stream: true,
      }),
    });
    if (!r.ok || !r.body) return null;
    const body = r.body;
    async function* iter(): AsyncGenerator<string> {
      for await (const evt of readSseJsonEvents(body)) {
        const choices = evt.choices as { delta?: { content?: string } }[] | undefined;
        const delta = choices?.[0]?.delta?.content;
        if (typeof delta === "string" && delta) yield delta;
      }
    }
    return { provider: `groq:${groqModel}`, chunks: iter() };
  } catch {
    return null;
  }
}

async function openGeminiStream(
  message: string,
  history: ChatTurn[],
  context: ChatContextPayload | null,
  maxTokens: number,
): Promise<{ provider: string; chunks: AsyncIterable<string> } | null> {
  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  if (!geminiKey) return null;
  const primaryModel = process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite";
  const models = Array.from(new Set([primaryModel, "gemini-3.5-flash-lite", "gemini-3.1-flash-lite"]));
  const contents = buildGeminiContents(message, history, context);

  for (const model of models) {
    try {
      const r = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:streamGenerateContent?alt=sse`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": geminiKey,
          },
          signal: AbortSignal.timeout(8_000),
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: TOEIC_SYSTEM_PROMPT }] },
            contents,
            generationConfig: { temperature: 0.2, maxOutputTokens: maxTokens },
          }),
        },
      );
      if (!r.ok || !r.body) {
        if (isFatalHttpStatus(r.status)) break;
        continue;
      }
      const body = r.body;
      async function* iter(): AsyncGenerator<string> {
        for await (const evt of readSseJsonEvents(body)) {
          const candidates = evt.candidates as { content?: { parts?: { text?: string }[] } }[] | undefined;
          const parts = candidates?.[0]?.content?.parts;
          if (Array.isArray(parts)) {
            for (const p of parts) {
              if (typeof p.text === "string" && p.text) yield p.text;
            }
          }
        }
      }
      return { provider: model, chunks: iter() };
    } catch { /* try next Gemini model */ }
  }
  return null;
}

function sanitizeHistory(raw: unknown, currentMessage?: string): ChatTurn[] {
  if (!Array.isArray(raw)) return [];
  const out: ChatTurn[] = [];
  for (const item of raw.slice(-6)) {
    if (!item || typeof item !== "object") continue;
    const role = (item as { role?: unknown }).role;
    const content = (item as { content?: unknown }).content;
    if ((role === "user" || role === "assistant") && typeof content === "string") {
      out.push({ role, content: content.trim().slice(0, 900) });
    }
  }
  if (
    currentMessage &&
    out.length > 0 &&
    out[out.length - 1].role === "user" &&
    out[out.length - 1].content === currentMessage.trim()
  ) {
    out.pop();
  }
  return out;
}

function sanitizeContext(raw: unknown): ChatContextPayload | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const ctx: ChatContextPayload = {
    questionId: typeof r.questionId === "number" || typeof r.questionId === "string" ? r.questionId : undefined,
    partNumber: typeof r.partNumber === "number" ? r.partNumber : undefined,
    questionContent: typeof r.questionContent === "string" ? r.questionContent.slice(0, 500) : undefined,
    options: Array.isArray(r.options) ? r.options.slice(0, 4).map((x) => String(x).slice(0, 200)) : undefined,
    correctOption: typeof r.correctOption === "string" ? r.correctOption.slice(0, 4) : undefined,
    chosenOption: typeof r.chosenOption === "string" ? r.chosenOption.slice(0, 4) : null,
    passageSnippet: typeof r.passageSnippet === "string" ? r.passageSnippet.slice(0, 600) : null,
    word: typeof r.word === "string" ? r.word.slice(0, 60) : undefined,
  };
  const hasAny =
    ctx.questionId !== undefined ||
    !!ctx.questionContent ||
    !!ctx.word ||
    !!ctx.correctOption ||
    !!ctx.passageSnippet;
  return hasAny ? ctx : null;
}

function validateAndCheckScope(params: { body: ChatRequestBody; rateKey: string }):
  | { errorStatus: number; errorMsg: string }
  | { message: string; history: ChatTurn[]; context: ChatContextPayload | null; inScope: boolean } {
  if (!checkRateLimit(params.rateKey)) {
    return {
      errorStatus: 429,
      errorMsg: "Bạn đang gửi quá nhanh. Vui lòng đợi một phút rồi thử lại.",
    };
  }
  const message = typeof params.body.message === "string" ? params.body.message.trim() : "";
  if (!message) {
    return { errorStatus: 400, errorMsg: "Vui lòng nhập câu hỏi TOEIC." };
  }
  if (message.length > 1200) {
    return { errorStatus: 400, errorMsg: "Câu hỏi tối đa 1.200 ký tự." };
  }
  const history = sanitizeHistory(params.body.history, message);
  const context = sanitizeContext(params.body.context);
  const scope = classifyToeicScope(message, !!context, history);
  return { message, history, context, inScope: scope.inScope };
}

export async function processToeicChat(params: {
  body: ChatRequestBody;
  rateKey: string;
}): Promise<{ status: number; payload: ChatResultPayload | { error: string } }> {
  const checked = validateAndCheckScope(params);
  if ("errorStatus" in checked) {
    return { status: checked.errorStatus, payload: { error: checked.errorMsg } };
  }
  const { message, history, context, inScope } = checked;

  if (!inScope) {
    return {
      status: 200,
      payload: {
        inScope: false,
        provider: "scope-guard",
        reply: OUT_OF_SCOPE_REPLY,
        cached: false,
      },
    };
  }

  // Layer 0A: Instant local zero-token reply
  const instant = tryInstantLocalReply(message, history, context);
  if (instant) {
    return {
      status: 200,
      payload: {
        inScope: true,
        provider: instant.provider,
        reply: instant.reply,
        cached: true,
      },
    };
  }

  // Layer 0B: Stateless cache check (memory + Postgres tp_ai_cache)
  const canCache = history.length === 0 && context?.questionId === undefined;
  const cacheKey = canCache ? buildChatCacheKey(message, context) : null;
  if (cacheKey) {
    const hit = await getCachedChat(cacheKey);
    if (hit) {
      return {
        status: 200,
        payload: {
          inScope: true,
          provider: hit.provider,
          reply: hit.reply,
          cached: true,
        },
      };
    }
  }

  const llm = await callLlmToeicTutor(message, history, context);
  if (llm) {
    const isOutOfScope = /^\[OUT_OF_SCOPE\]/i.test(llm.reply.trim());
    if (isOutOfScope) {
      const cleaned = llm.reply.replace(/^\[OUT_OF_SCOPE\]\s*/i, "").trim() || OUT_OF_SCOPE_REPLY;
      return {
        status: 200,
        payload: {
          inScope: false,
          provider: llm.provider,
          reply: cleaned,
          cached: false,
        },
      };
    }
    if (cacheKey) setCachedChat(cacheKey, llm.reply, llm.provider);
    return {
      status: 200,
      payload: {
        inScope: true,
        provider: llm.provider,
        reply: llm.reply,
        cached: false,
      },
    };
  }

  const reply = await buildDeterministicToeicReply(message, context);
  return {
    status: 200,
    payload: {
      inScope: true,
      provider: "toeicpulse-tutor-v1",
      reply,
      cached: false,
    },
  };
}

function encodeSseEvent(event: string, data: unknown): Uint8Array {
  return new TextEncoder().encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
}

function buildImmediateSseResponse(payload: ChatResultPayload): Response {
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(
        encodeSseEvent("meta", {
          inScope: payload.inScope,
          provider: payload.provider,
          cached: !!payload.cached,
        }),
      );
      controller.enqueue(encodeSseEvent("delta", { text: payload.reply }));
      controller.enqueue(
        encodeSseEvent("done", {
          inScope: payload.inScope,
          provider: payload.provider,
          cached: !!payload.cached,
        }),
      );
      controller.close();
    },
  });
  return new Response(stream, {
    status: 200,
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      "X-Accel-Buffering": "no",
    },
  });
}

export async function handleToeicChatRequest(req: Request): Promise<Response> {
  try {
    const hdr = req.headers.get("authorization");
    const claims = hdr?.startsWith("Bearer ") ? verifyAccessToken(hdr.slice(7).trim()) : null;
    const ip =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      req.headers.get("x-real-ip") ||
      "anonymous";
    const rateKey = claims ? `user:${claims.sub}` : `ip:${ip}`;
    const body = (await req.json().catch(() => ({}))) as ChatRequestBody;
    const wantsStream =
      body.stream === true || (req.headers.get("accept") || "").includes("text/event-stream");

    if (!wantsStream) {
      const res = await processToeicChat({ body, rateKey });
      return NextResponse.json(res.payload, { status: res.status });
    }

    const checked = validateAndCheckScope({ body, rateKey });
    if ("errorStatus" in checked) {
      return NextResponse.json({ error: checked.errorMsg }, { status: checked.errorStatus });
    }
    const { message, history, context, inScope } = checked;

    if (!inScope) {
      return buildImmediateSseResponse({
        inScope: false,
        provider: "scope-guard",
        reply: OUT_OF_SCOPE_REPLY,
        cached: false,
      });
    }

    const instant = tryInstantLocalReply(message, history, context);
    if (instant) {
      return buildImmediateSseResponse({
        inScope: true,
        provider: instant.provider,
        reply: instant.reply,
        cached: true,
      });
    }

    const canCache = history.length === 0 && context?.questionId === undefined;
    const cacheKey = canCache ? buildChatCacheKey(message, context) : null;
    if (cacheKey) {
      const hit = await getCachedChat(cacheKey);
      if (hit) {
        return buildImmediateSseResponse({
          inScope: true,
          provider: hit.provider,
          reply: hit.reply,
          cached: true,
        });
      }
    }

    const maxTokens = computeMaxTokens(message, context);
    const openAiMsgs = buildOpenAiMessages(message, history, context);

    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        let finalProvider = "toeicpulse-tutor-v1";
        let finalInScope = true;
        let fullText = "";

        const emitMeta = (scopeFlag: boolean, prov: string) => {
          finalInScope = scopeFlag;
          finalProvider = prov;
          controller.enqueue(encodeSseEvent("meta", { inScope: scopeFlag, provider: prov, cached: false }));
        };
        const emitDelta = (text: string) => {
          controller.enqueue(encodeSseEvent("delta", { text }));
        };

        try {
          // 1. Primary fast stream: Groq
          const groqStream = await openGroqStream(openAiMsgs, maxTokens);
          if (groqStream) {
            const res = await streamLlmWithOutOfScopeFilter(
              groqStream.chunks,
              groqStream.provider,
              emitMeta,
              emitDelta,
            );
            fullText = res.fullText;
            finalInScope = res.inScope;
          }

          // 2. Fallback stream: Gemini
          if (!fullText) {
            const geminiStream = await openGeminiStream(message, history, context, maxTokens);
            if (geminiStream) {
              const res = await streamLlmWithOutOfScopeFilter(
                geminiStream.chunks,
                geminiStream.provider,
                emitMeta,
                emitDelta,
              );
              fullText = res.fullText;
              finalInScope = res.inScope;
            }
          }

          // 3. Fallback non-streaming OpenAI or deterministic TOEIC tutor
          if (!fullText) {
            const detReply = await buildDeterministicToeicReply(message, context);
            emitMeta(true, "toeicpulse-tutor-v1");
            emitDelta(detReply);
            fullText = detReply;
          } else if (finalInScope && cacheKey) {
            setCachedChat(cacheKey, fullText, finalProvider);
          }
        } catch {
          if (!fullText) {
            const fallback = await buildDeterministicToeicReply(message, context);
            emitMeta(true, "toeicpulse-tutor-v1");
            emitDelta(fallback);
          }
        } finally {
          controller.enqueue(
            encodeSseEvent("done", {
              inScope: finalInScope,
              provider: finalProvider,
              cached: false,
            }),
          );
          controller.close();
        }
      },
    });

    return new Response(stream, {
      status: 200,
      headers: {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        "X-Accel-Buffering": "no",
      },
    });
  } catch {
    return NextResponse.json(
      { error: "Không thể xử lý yêu cầu lúc này. Vui lòng thử lại." },
      { status: 500 },
    );
  }
}
