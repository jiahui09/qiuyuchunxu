import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createStudyBackupPayload,
  parseStudyBackupPayload,
  mergeBackupData,
  formatStorageSize,
} from './storageCore';
import { parseArticleText } from './textParser';
import type { Article, VocabEntry } from '../types/study';

test('createStudyBackupPayload and parseStudyBackupPayload round-trip cleanly', () => {
  const articles: Article[] = [
    {
      id: 'a1',
      title: 'Test Essay',
      createdAt: 100,
      updatedAt: 200,
      sentences: parseArticleText('Hello world. Second line.', 'a1'),
    },
  ];
  const vocab: VocabEntry[] = [
    {
      id: 'v1',
      word: 'prose',
      meaning: '散文',
      note: '',
      mastered: false,
      reviewCount: 0,
      createdAt: 100,
    },
  ];

  const payload = createStudyBackupPayload(articles, vocab, 'a1');
  const raw = JSON.stringify(payload);
  const parsed = parseStudyBackupPayload(raw);

  assert.equal(parsed.ok, true);
  if (parsed.ok) {
    assert.equal(parsed.data.articles.length, 1);
    assert.equal(parsed.data.vocab.length, 1);
    assert.equal(parsed.data.activeArticleId, 'a1');
  }
});

test('parseStudyBackupPayload rejects malformed JSON and missing fields', () => {
  const badJson = parseStudyBackupPayload('{invalid');
  assert.equal(badJson.ok, false);

  const missingFields = parseStudyBackupPayload(JSON.stringify({ articles: [] }));
  assert.equal(missingFields.ok, false);
});

test('mergeBackupData deduplicates articles by id and vocab by case-insensitive word', () => {
  const currentArticles: Article[] = [
    {
      id: 'a1',
      title: 'Current',
      createdAt: 1,
      updatedAt: 1,
      sentences: parseArticleText('Current text.', 'a1'),
    },
  ];
  const currentVocab: VocabEntry[] = [
    {
      id: 'v1',
      word: 'Clarity',
      meaning: '清晰',
      note: '',
      mastered: false,
      reviewCount: 0,
      createdAt: 1,
    },
  ];

  const incoming = createStudyBackupPayload(
    [
      currentArticles[0],
      {
        id: 'a2',
        title: 'Incoming',
        createdAt: 2,
        updatedAt: 2,
        sentences: parseArticleText('Incoming text.', 'a2'),
      },
    ],
    [
      {
        id: 'v2',
        word: 'clarity',
        meaning: 'duplicate',
        note: '',
        mastered: true,
        reviewCount: 1,
        createdAt: 2,
      },
      {
        id: 'v3',
        word: 'nuance',
        meaning: '细微差别',
        note: '',
        mastered: false,
        reviewCount: 0,
        createdAt: 3,
      },
    ],
    'a2'
  );

  const merged = mergeBackupData(currentArticles, currentVocab, incoming, 'merge');
  assert.equal(merged.articles.length, 2);
  assert.equal(merged.vocab.length, 2);
  assert.equal(merged.vocab[0].meaning, '清晰');
});

test('formatStorageSize formats bytes, KB, and MB cleanly', () => {
  assert.equal(formatStorageSize(512), '512 B');
  assert.equal(formatStorageSize(2048), '2.0 KB');
  assert.equal(formatStorageSize(1024 * 1024 * 1.5), '1.50 MB');
});
