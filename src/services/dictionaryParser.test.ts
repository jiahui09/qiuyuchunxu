import test from 'node:test';
import assert from 'node:assert/strict';
import {
  cleanWordQuery,
  isSingleWordQuery,
  parseDictionaryApiResponse,
  vocabEntryToDictionaryResult,
} from './dictionaryParser';

test('cleanWordQuery strips surrounding punctuation and normalizes case', () => {
  assert.equal(cleanWordQuery('  "Discipline," '), 'discipline');
  assert.equal(cleanWordQuery("don't!"), "don't");
  assert.equal(cleanWordQuery('well-known.'), 'well-known');
  assert.equal(cleanWordQuery('...'), '');
});

test('isSingleWordQuery distinguishes single words and multi-word phrases', () => {
  assert.equal(isSingleWordQuery('discipline'), true);
  assert.equal(isSingleWordQuery('quiet form'), false);
});

test('parseDictionaryApiResponse extracts phonetics, audio, EN definitions and ZH gloss', () => {
  const dictPayload = [
    {
      phonetics: [
        { text: '/ˈdɪsəplɪn/', audio: '' },
        { text: '/ˈdɪs.ə.plɪn/', audio: 'https://example.com/discipline.mp3' },
      ],
      meanings: [
        {
          partOfSpeech: 'noun',
          definitions: [
            {
              definition: 'The practice of training people to obey rules.',
              example: 'Reading slowly is a quiet form of discipline.',
            },
          ],
        },
      ],
    },
  ];
  const zhPayload = {
    responseData: {
      translatedText: '纪律；训练；学科',
    },
  };

  const result = parseDictionaryApiResponse('discipline', dictPayload, zhPayload);
  assert.ok(result);
  assert.equal(result.word, 'discipline');
  assert.equal(result.phonetic, '/ˈdɪsəplɪn/');
  assert.equal(result.audioUrl, 'https://example.com/discipline.mp3');
  assert.equal(result.zhMeaning, '纪律；训练；学科');
  assert.equal(result.meanings.length, 1);
  assert.equal(result.meanings[0].definitions[0].example, 'Reading slowly is a quiet form of discipline.');
});

test('parseDictionaryApiResponse ignores identical echoed translation and returns null when empty', () => {
  const result = parseDictionaryApiResponse(
    'xyzunknown',
    { title: 'No Definitions Found' },
    { responseData: { translatedText: 'xyzunknown' } }
  );
  assert.equal(result, null);
});

test('vocabEntryToDictionaryResult builds offline fallback from saved vocabulary', () => {
  const res = vocabEntryToDictionaryResult({
    id: 'v1',
    word: 'nuance',
    phonetic: '/ˈnjuːɑːns/',
    partOfSpeech: 'noun',
    meaning: '细微差别',
    note: '阅读高频词',
    contextSentence: 'Sensitivity to nuance.',
    mastered: false,
    reviewCount: 0,
    createdAt: 1000,
  });
  assert.equal(res.word, 'nuance');
  assert.equal(res.zhMeaning, '细微差别');
  assert.equal(res.fromOfflineCache, true);
  assert.equal(res.meanings[0].definitions[0].definition, '阅读高频词');
});
