import test from 'node:test';
import assert from 'node:assert/strict';
import {
  splitParagraphIntoSentences,
  parseArticleText,
  computeArticleProgress,
  buildTextSegments,
  upsertHighlight,
  cleanClickedWord,
  filterVocabulary,
  buildReviewQueue,
} from './textParser';
import type { VocabEntry } from '../types/study';

test('splitParagraphIntoSentences handles abbreviations, decimals, and quotes', () => {
  const text =
    'Dr. Smith visited the U.S. in 2024. He said, "Pi is roughly 3.14!" Did Mr. Lee agree? Yes, he did.';
  const result = splitParagraphIntoSentences(text);
  assert.deepEqual(result, [
    'Dr. Smith visited the U.S. in 2024.',
    'He said, "Pi is roughly 3.14!"',
    'Did Mr. Lee agree?',
    'Yes, he did.',
  ]);
});

test('parseArticleText preserves paragraph indices across multi-paragraph prose', () => {
  const raw = `First sentence. Second sentence!\n\nThird sentence in paragraph two.`;
  const items = parseArticleText(raw, 'test');
  assert.equal(items.length, 3);
  assert.equal(items[0].paragraphIndex, 0);
  assert.equal(items[1].paragraphIndex, 0);
  assert.equal(items[2].paragraphIndex, 1);
  assert.equal(items[2].id, 'test-3');
});

test('computeArticleProgress counts translated sentences and highlights accurately', () => {
  const items = parseArticleText('One. Two. Three. Four.');
  items[0].translation = '一。';
  items[2].translation = '三。';
  items[0].highlights = upsertHighlight([], {
    start: 0,
    end: 3,
    text: 'One',
    color: 'amber',
    note: '数字一',
  });

  const progress = computeArticleProgress(items);
  assert.deepEqual(progress, {
    total: 4,
    translated: 2,
    percentage: 50,
    highlightCount: 1,
  });
});

test('buildTextSegments splits text around non-overlapping highlights', () => {
  const text = 'Learning English line by line builds clarity.';
  const hl1 = upsertHighlight([], {
    start: 9,
    end: 16,
    text: 'English',
    color: 'sky',
    note: '英语',
  });
  const hl2 = upsertHighlight(hl1, {
    start: 30,
    end: 36,
    text: 'builds',
    color: 'emerald',
    note: '培养',
  });

  const segments = buildTextSegments(text, hl2);
  assert.equal(segments.length, 5);
  assert.equal(segments[0].text, 'Learning ');
  assert.equal(segments[1].text, 'English');
  assert.equal(segments[1].highlight?.color, 'sky');
  assert.equal(segments[2].text, ' line by line ');
  assert.equal(segments[3].text, 'builds');
  assert.equal(segments[3].highlight?.color, 'emerald');
  assert.equal(segments[4].text, ' clarity.');
});

test('upsertHighlight replaces overlapping spans cleanly', () => {
  const initial = upsertHighlight([], {
    start: 0,
    end: 8,
    text: 'Learning',
    color: 'amber',
    note: 'old',
  });
  const updated = upsertHighlight(initial, {
    start: 4,
    end: 16,
    text: 'ning English',
    color: 'rose',
    note: 'new',
  });
  assert.equal(updated.length, 1);
  assert.equal(updated[0].color, 'rose');
});

test('cleanClickedWord strips surrounding punctuation while keeping apostrophes and hyphens', () => {
  assert.equal(cleanClickedWord('"well-known,"'), 'well-known');
  assert.equal(cleanClickedWord("isn't."), "isn't");
  assert.equal(cleanClickedWord('(clarity)'), 'clarity');
});

test('filterVocabulary and buildReviewQueue prioritize unmastered words', () => {
  const entries: VocabEntry[] = [
    {
      id: '1',
      word: 'eloquent',
      meaning: '雄辩的',
      note: '',
      mastered: true,
      reviewCount: 2,
      createdAt: 1,
    },
    {
      id: '2',
      word: 'nuance',
      meaning: '细微差别',
      note: '常考词汇',
      mastered: false,
      reviewCount: 1,
      createdAt: 2,
    },
    {
      id: '3',
      word: 'ubiquitous',
      meaning: '无处不在的',
      note: '',
      mastered: false,
      reviewCount: 0,
      createdAt: 3,
    },
  ];

  assert.equal(filterVocabulary(entries, '细微', 'all').length, 1);
  assert.equal(filterVocabulary(entries, '', 'learning').length, 2);

  const queue = buildReviewQueue(entries);
  assert.deepEqual(
    queue.map((e) => e.word),
    ['ubiquitous', 'nuance']
  );
});
