import test from 'node:test';
import assert from 'node:assert/strict';
import { parseDictionaryFileContent } from './offlineDictImport';
import { lookupCoreDictionary } from './coreDictionary';

test('parseDictionaryFileContent parses ECDICT CSV with quoted fields and escaped newlines', () => {
  const csv = [
    'word,phonetic,definition,translation,pos,collins,oxford,tag,bnc,frq,exchange,detail,audio',
    'discipline,ˈdɪsəplɪn,"n. training to obey rules\\nv. train by instruction","n. 纪律; 学科\\nvt. 训练, 管教",n/v,3,1,cet4 cet6,1800,1900,,,',
    '"a, b",test,"def line","词义 A",n,,,,,,,,',
  ].join('\n');

  const entries = parseDictionaryFileContent(csv, 'ecdict.csv');
  assert.equal(entries.length, 2);
  assert.equal(entries[0].word, 'discipline');
  assert.equal(entries[0].phonetic, '/ˈdɪsəplɪn/');
  assert.equal(entries[0].zhMeaning, 'n. 纪律; 学科；vt. 训练, 管教');
  assert.equal(entries[0].meanings[0].partOfSpeech, 'n');
  assert.equal(entries[0].meanings[0].definitions.length, 2);
  assert.equal(entries[1].word, 'a, b');
});

test('parseDictionaryFileContent parses simple TSV wordlists', () => {
  const tsv = 'ephemeral\t短暂的；朝生暮死的\nubiquitous\t无处不在的';
  const entries = parseDictionaryFileContent(tsv, 'vocab.tsv');
  assert.equal(entries.length, 2);
  assert.equal(entries[0].word, 'ephemeral');
  assert.equal(entries[0].zhMeaning, '短暂的；朝生暮死的');
});

test('parseDictionaryFileContent parses JSON dictionary map and array', () => {
  const mapJson = JSON.stringify({
    resilient: { phonetic: '/rɪˈzɪliənt/', zhMeaning: '有韧性的；能迅速恢复的' },
    pragmatic: '务实的；实用主义的',
  });
  const entries = parseDictionaryFileContent(mapJson, 'dict.json');
  assert.equal(entries.length, 2);
  assert.equal(entries[0].phonetic, '/rɪˈzɪliənt/');
  assert.equal(entries[1].zhMeaning, '务实的；实用主义的');
});

test('lookupCoreDictionary provides immediate offline lookup for built-in vocabulary', () => {
  const res = lookupCoreDictionary('Nuance');
  assert.ok(res);
  assert.equal(res.word, 'nuance');
  assert.equal(res.fromOfflineCache, true);
  assert.ok(res.zhMeaning.includes('细微差别'));
});
