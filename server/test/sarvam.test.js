import test from 'node:test';
import assert from 'node:assert';
import {
  sanitizeSarvamKeyterms,
  mapLanguageToSarvamSTT,
  mapLanguageToSarvamTTS,
  getSpeakerForLanguage,
  transcribeWithSaaras,
  synthesizeWithBulbul,
  WAREHOUSE_KEYTERMS,
  BULBUL_V4_SUPPORTED_LANGUAGES
} from '../src/sarvamService.js';

test('sanitizeSarvamKeyterms preserves valid warehouse terms and enforces 50-term / 64-char limits', () => {
  const result = sanitizeSarvamKeyterms(WAREHOUSE_KEYTERMS);
  assert.ok(result.length > 0 && result.length <= 50);
  for (const term of result) {
    assert.ok(term.length <= 64, `Term "${term}" exceeds 64 chars`);
  }

  // Test filtering of > 64 char terms, duplicates, and > 50 terms
  const manyTerms = Array.from({ length: 65 }, (_, i) => `WarehouseTerm_${i}`);
  manyTerms.push('A'.repeat(70)); // > 64 chars
  manyTerms.push('');
  manyTerms.push('   ');
  manyTerms.push('WarehouseTerm_0'); // duplicate

  const sanitizedMany = sanitizeSarvamKeyterms(manyTerms);
  assert.strictEqual(sanitizedMany.length, 50);
  assert.strictEqual(sanitizedMany.some((t) => t.length > 64), false);
});

test('mapLanguageToSarvamSTT maps auto-detect to unknown and Indian languages to BCP-47', () => {
  assert.strictEqual(mapLanguageToSarvamSTT('auto'), 'unknown');
  assert.strictEqual(mapLanguageToSarvamSTT('auto-detect'), 'unknown');
  assert.strictEqual(mapLanguageToSarvamSTT(''), 'unknown');
  assert.strictEqual(mapLanguageToSarvamSTT(null), 'unknown');

  assert.strictEqual(mapLanguageToSarvamSTT('te-IN'), 'te-IN');
  assert.strictEqual(mapLanguageToSarvamSTT('telugu'), 'te-IN');
  assert.strictEqual(mapLanguageToSarvamSTT('hi-IN'), 'hi-IN');
  assert.strictEqual(mapLanguageToSarvamSTT('hindi'), 'hi-IN');
  assert.strictEqual(mapLanguageToSarvamSTT('en-IN'), 'en-IN');
  assert.strictEqual(mapLanguageToSarvamSTT('ta-IN'), 'ta-IN');
  assert.strictEqual(mapLanguageToSarvamSTT('kn-IN'), 'kn-IN');
  assert.strictEqual(mapLanguageToSarvamSTT('ml-IN'), 'ml-IN');
  assert.strictEqual(mapLanguageToSarvamSTT('bn-IN'), 'bn-IN');
  assert.strictEqual(mapLanguageToSarvamSTT('mr-IN'), 'mr-IN');
  assert.strictEqual(mapLanguageToSarvamSTT('gu-IN'), 'gu-IN');
  assert.strictEqual(mapLanguageToSarvamSTT('pa-IN'), 'pa-IN');
  assert.strictEqual(mapLanguageToSarvamSTT('od-IN'), 'od-IN');
});

test('Bulbul v4 Flash language support and persona selection', () => {
  assert.strictEqual(BULBUL_V4_SUPPORTED_LANGUAGES.has('te-IN'), true);
  assert.strictEqual(BULBUL_V4_SUPPORTED_LANGUAGES.has('hi-IN'), true);
  assert.strictEqual(BULBUL_V4_SUPPORTED_LANGUAGES.has('en-IN'), true);
  assert.strictEqual(BULBUL_V4_SUPPORTED_LANGUAGES.has('ml-IN'), false);
  assert.strictEqual(BULBUL_V4_SUPPORTED_LANGUAGES.has('od-IN'), false);

  assert.strictEqual(mapLanguageToSarvamTTS('auto'), 'en-IN');
  assert.strictEqual(mapLanguageToSarvamTTS('te-IN'), 'te-IN');
  assert.ok(getSpeakerForLanguage('hi-IN').length > 0);
  assert.ok(getSpeakerForLanguage('te-IN').length > 0);
});

test('transcribeWithSaaras and synthesizeWithBulbul fail safely with fallback flag when unconfigured', async () => {
  const prevKey = process.env.SARVAM_API_KEY;
  process.env.SARVAM_API_KEY = '';

  try {
    await transcribeWithSaaras(Buffer.from('dummy'), 'test.webm', 'audio/webm', 'auto');
    assert.fail('Should have thrown fallback error when unconfigured');
  } catch (err) {
    assert.strictEqual(err.fallback, true);
  }

  try {
    await synthesizeWithBulbul('Hello warehouse', 'en-IN');
    assert.fail('Should have thrown fallback error when unconfigured');
  } catch (err) {
    assert.strictEqual(err.fallback, true);
  }

  if (prevKey !== undefined) {
    process.env.SARVAM_API_KEY = prevKey;
  }
});
