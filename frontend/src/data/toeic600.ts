import rawData from "./toeic600.json";

export type VocabFocusTag = "grammar" | "listening" | "reading";

export interface ToeicVocabTopic {
  id: string;
  nameVi: string;
  nameEn: string;
  focus: string;
  description: string;
}

export interface ToeicVocabItem {
  id: number;
  word: string;
  phonetic: string;
  pos: string;
  meaningVi: string;
  topicId: string;
  tags: VocabFocusTag[];
  highFreq: boolean;
  exampleEn: string;
  exampleVi: string;
  examTip: string;
}

interface Toeic600Payload {
  version: string;
  totalWords: number;
  grammarCount: number;
  listeningCount: number;
  topics: ToeicVocabTopic[];
  words: ToeicVocabItem[];
}

const payload = rawData as Toeic600Payload;

export const TOEIC_600_META = {
  version: payload.version,
  totalWords: payload.totalWords,
  grammarCount: payload.grammarCount,
  listeningCount: payload.listeningCount,
};

export const TOEIC_TOPICS: ToeicVocabTopic[] = payload.topics;
export const TOEIC_600_WORDS: ToeicVocabItem[] = payload.words;

const WORD_INDEX = new Map<string, ToeicVocabItem>();
for (const item of TOEIC_600_WORDS) {
  WORD_INDEX.set(item.word.toLowerCase(), item);
}

const TOPIC_MAP = new Map<string, ToeicVocabTopic>();
for (const topic of TOEIC_TOPICS) {
  TOPIC_MAP.set(topic.id, topic);
}

export function getTopicById(topicId: string): ToeicVocabTopic | undefined {
  return TOPIC_MAP.get(topicId);
}

export function findVocabByWord(input: string): ToeicVocabItem | null {
  const clean = input.trim().toLowerCase().replace(/[^a-z\s-]/g, "");
  if (!clean) return null;
  const exact = WORD_INDEX.get(clean);
  if (exact) return exact;

  // Handle simple plural / inflected English forms
  const candidates = [
    clean.replace(/ies$/, "y"),
    clean.replace(/es$/, ""),
    clean.replace(/s$/, ""),
    clean.replace(/ied$/, "y"),
    clean.replace(/ed$/, ""),
    clean.replace(/ing$/, ""),
    clean.replace(/ly$/, ""),
  ];
  for (const c of candidates) {
    if (c.length >= 3 && WORD_INDEX.has(c)) {
      return WORD_INDEX.get(c)!;
    }
  }
  return null;
}

export function searchVocab(query: string, limit = 8): ToeicVocabItem[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const out: ToeicVocabItem[] = [];
  for (const item of TOEIC_600_WORDS) {
    if (
      item.word.toLowerCase().includes(q) ||
      item.meaningVi.toLowerCase().includes(q) ||
      item.examTip.toLowerCase().includes(q)
    ) {
      out.push(item);
      if (out.length >= limit) break;
    }
  }
  return out;
}
