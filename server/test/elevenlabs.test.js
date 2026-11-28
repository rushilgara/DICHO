import test from 'node:test';
import assert from 'node:assert';
import {
  sanitizeAndValidateKeyterms,
  mapLanguageToScribe,
  synthesizeSpeech,
  WAREHOUSE_KEYTERMS
} from '../src/elevenLabsService.js';

test('sanitizeAndValidateKeyterms preserves valid warehouse terms under 50 chars', () => {
  const result = sanitizeAndValidateKeyterms(WAREHOUSE_KEYTERMS);
  assert.ok(result.length > 0);
  for (const term of result) {
    assert.ok(term.length <= 50, `Term "${term}" exceeds 50 chars`);
    assert.ok(term.split(/\s+/).length <= 5, `Term "${term}" exceeds 5 words`);
    assert.strictEqual(/[<>{}[\]\\]/.test(term), false, `Term "${term}" has forbidden chars`);
  }
});

test('sanitizeAndValidateKeyterms filters out long sentences and terms > 50 characters', () => {
  const terms = [
    'DICHO',
    'This is an entire spoken transcript sentence that is way too long to be a single keyword and should be rejected', // > 50 chars
    'carton',
    'another term with too many words one two three four five six', // > 5 words
    'waffle T-shirts',
    '<invalid_tag>', // contains < >
    '',
    '   ',
    null,
    undefined,
    'DICHO' // duplicate
  ];

  const sanitized = sanitizeAndValidateKeyterms(terms);

  assert.deepStrictEqual(sanitized, ['DICHO', 'carton', 'waffle T-shirts']);
});

test('sanitizeAndValidateKeyterms returns empty array when given no valid keyterms', () => {
  assert.deepStrictEqual(sanitizeAndValidateKeyterms([]), []);
  assert.deepStrictEqual(sanitizeAndValidateKeyterms(null), []);
  assert.deepStrictEqual(sanitizeAndValidateKeyterms(['', '   ']), []);
});

test('mapLanguageToScribe correctly maps locales to ISO 639-1 or null for auto', () => {
  assert.strictEqual(mapLanguageToScribe('te-IN'), 'te');
  assert.strictEqual(mapLanguageToScribe('telugu'), 'te');
  assert.strictEqual(mapLanguageToScribe('hi-IN'), 'hi');
  assert.strictEqual(mapLanguageToScribe('hindi'), 'hi');
  assert.strictEqual(mapLanguageToScribe('en-IN'), 'en');
  assert.strictEqual(mapLanguageToScribe('english'), 'en');
  assert.strictEqual(mapLanguageToScribe('auto'), null);
  assert.strictEqual(mapLanguageToScribe('auto-detect'), null);
  assert.strictEqual(mapLanguageToScribe(''), null);
  assert.strictEqual(mapLanguageToScribe(null), null);
});

test('synthesizeSpeech rejects Telugu on eleven_multilingual_v2 with honest fallback flag', async () => {
  try {
    await synthesizeSpeech('600 Waffle T-Shirts రావాల్సి ఉంది', 'te-IN');
    assert.fail('Should have thrown fallback error for Telugu');
  } catch (err) {
    assert.strictEqual(err.fallback, true);
    assert.ok(err.message.includes('Telugu') || err.message.includes('fallback') || err.message.includes('browser'));
  }
});
