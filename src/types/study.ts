export type HighlightColor = 'amber' | 'sky' | 'emerald' | 'rose';

export interface HighlightAnnotation {
  id: string;
  start: number;
  end: number;
  text: string;
  color: HighlightColor;
  note: string;
  createdAt: number;
}

export interface SentenceItem {
  id: string;
  paragraphIndex: number;
  english: string;
  translation: string;
  highlights: HighlightAnnotation[];
}

export interface Article {
  id: string;
  title: string;
  sourceLabel?: string;
  createdAt: number;
  updatedAt: number;
  sentences: SentenceItem[];
}

export interface VocabEntry {
  id: string;
  word: string;
  phonetic?: string;
  meaning: string;
  partOfSpeech?: string;
  note: string;
  contextSentence?: string;
  articleId?: string;
  sentenceId?: string;
  mastered: boolean;
  reviewCount: number;
  createdAt: number;
  lastReviewedAt?: number;
}

export interface DictionaryMeaning {
  partOfSpeech: string;
  definitions: Array<{
    definition: string;
    example?: string;
  }>;
}

export interface DictionaryResult {
  word: string;
  phonetic: string;
  audioUrl: string;
  zhMeaning: string;
  meanings: DictionaryMeaning[];
  fromOfflineCache?: boolean;
}

export type DisplayMode = 'bilingual' | 'reading' | 'quiz';
export type CompanionTab = 'dictionary' | 'vocabulary' | 'annotations';
export type VocabSubMode = 'list' | 'review';
