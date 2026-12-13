// Run with node --test scripts/test-passage-model.mjs. All data are synthetic.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  answered, complete, fresh, mark, ordered, range, toggleParagraph, validate
} from '../static/blog/metaharness-review/model.js';

const study = {
  version: 'test', manifest: 'fixture', readers: { red: 'R', green: 'G', blue: 'B' },
  items: ['north', 'east', 'south', 'west', 'center', 'upper', 'lower'].map(id => ({
    id, tokens: [0, 0, 0, 1, 1, 1, 1].map((p,i) => ({ p, t: 'word' + i }))
  }))
};
const item = study.items[0];
function submission(answers) {
  return {
    version: study.version, manifest: study.manifest, reader: 'red',
    updated: '2026-01-01T00:00:00.000Z', answers: { [item.id]: answers }
  };
}

test('only explicit completion fills discourse gaps or records an empty answer', () => {
  assert.equal(answered(undefined), false);
  assert.equal(answered(fresh()), false);
  const discourse = complete(item, 'discourse', [[1,2,'meta'], [3,5,'meta']]);
  assert.deepEqual(discourse.spans, [
    [0,1,'object'], [1,2,'meta'], [2,3,'object'], [3,5,'meta'], [5,7,'object']
  ]);
  assert.deepEqual(complete(item, 'discourse', []).spans, [[0,7,'object']]);
  const hedge = complete(item, 'hedge', []);
  assert.deepEqual(hedge, {status:'done', spans:[]});
  assert.ok(answered(hedge));
  const data = submission({discourse, hedge, passive:fresh()});
  assert.deepEqual(validate(study, JSON.parse(JSON.stringify(data))), data);
});

test('a backward drag saves a half-open span and adjacent marks remain separate', () => {
  const original = mark([], 3, 1, 'passive');
  const pair = mark(original, 4, 4, 'passive');
  assert.deepEqual(pair, [[1,4,'passive'], [4,5,'passive']]);
  assert.deepEqual(mark(pair, 1, 3, 'passive'), [[4,5,'passive']]);
  assert.deepEqual(original, [[1,4,'passive']]);
  for (const [a,b] of [[0,1], [1,2], [2,2], [3,6], [0,6]]) {
    assert.throws(() => mark(original, a, b, 'passive'), /overlap/);
  }
  // The same words may receive independent labels in different tasks.
  validate(study, submission({
    passive: complete(item, 'passive', pair),
    hedge: complete(item, 'hedge', [[1,2,'hedge']])
  }));
});

test('paragraph labels can coexist and toggle independently across paragraphs', () => {
  assert.deepEqual(range(item, 0), [0,3]);
  assert.deepEqual(range(item, 1), [3,7]);
  let spans = toggleParagraph(item, [], 1, 'intuition');
  spans = toggleParagraph(item, spans, 0, 'example');
  spans = toggleParagraph(item, spans, 1, 'example');
  assert.deepEqual(spans, [[0,3,'example'], [3,7,'example'], [3,7,'intuition']]);
  validate(study, submission({paragraph:complete(item, 'paragraph', spans)}));
  assert.deepEqual(toggleParagraph(item, spans, 1, 'example'), [[0,3,'example'], [3,7,'intuition']]);
});

test('each reader has a repeatable permutation of the same passages', () => {
  const ids = items => items.map(v => v.id);
  const before = ids(study.items);
  const orders = Object.keys(study.readers).map(reader => {
    const order = ids(ordered(study, reader));
    assert.deepEqual(ids(ordered(study, reader)), order);
    assert.deepEqual([...order].sort(), [...before].sort());
    return order.join(',');
  });
  assert.equal(new Set(orders).size, 3);
  assert.deepEqual(ids(study.items), before);
});

test('imports reject mismatched metadata, invalid ranges and incomplete partitions', () => {
  const reject = data => assert.throws(() => validate(study, data), /answer file/);
  for (const patch of [
    {reader:'other'}, {reader:'toString'}, {manifest:'old'}, {version:'old'}, {updated:'invalid'},
    {answers:{unknown:{}}}, {answers:[]}, {extra:'field'}
  ]) reject({...submission({}), ...patch});
  reject(submission({unknown:fresh()}));
  reject(submission({hedge:{status:'skipped',spans:[]}}));
  for (const spans of [
    [[-1,2,'hedge']], [[1,8,'hedge']], [[1,1,'hedge']], [[1.5,2,'hedge']],
    [[1,2,'nominal']], [[0,3,'hedge'], [2,4,'hedge']], [[0,2]], [null]
  ]) reject(submission({hedge:{status:'done', spans}}));
  for (const spans of [[], [[1,7,'meta']], [[0,6,'object']], [[0,2,'meta'], [3,7,'object']]]) {
    reject(submission({discourse:{status:'done', spans}}));
  }
  for (const spans of [[[0,2,'example']], [[0,7,'intuition']], [[0,3,'example'],[0,3,'example']]]) {
    reject(submission({paragraph:{status:'done', spans}}));
  }
  for (const status of ['draft','flag','unclear']) {
    validate(study, submission({discourse:{status, spans:[[2,4,'meta']]}}));
  }
});
