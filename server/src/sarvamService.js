import crypto from 'crypto';

/**
 * DICHO Sarvam AI Voice Engine Service
 * Provides Speech-to-Text (Saaras v4) and Natural Text-to-Speech (Bulbul v4 Flash)
 * with SHA-256 audio caching, automatic language detection, and browser fallback support.
 */

// In-memory TTS audio cache: hash(speaker + model + lang + text) -> { buffer, contentType }
const ttsCache = new Map();
const MAX_CACHE_ENTRIES = 120;

// Warehouse vocabulary for Saaras v4 keyterm prompting (max 50 terms, max 64 chars each)
export const WAREHOUSE_KEYTERMS = [
  'DICHO',
  'GRN',
  'consignment',
  'shipment',
  'supplier',
  'carton',
  'cartons',
  'pieces',
  'quantity',
  'received',
  'missing',
  'damaged',
  'discrepancy',
  'waffle T-shirts',
  'Basmati rice',
  'inventory',
  'Vardhman',
  'KRBL',
  'Safety Helmets',
  'Corrugated Boxes'
];

// Supported languages for Bulbul v4 Flash
export const BULBUL_V4_SUPPORTED_LANGUAGES = new Set([
  'te-IN',
  'hi-IN',
  'en-IN',
  'ta-IN',
  'kn-IN',
  'mr-IN',
  'gu-IN',
  'bn-IN',
  'pa-IN'
]);

/**
 * Sanitizes and validates keyterms for Sarvam Saaras v4.
 * Constraints: max 50 terms, max 64 characters per term, no empty/duplicate entries.
 * @param {string[]} terms
 * @returns {string[]}
 */
export function sanitizeSarvamKeyterms(terms) {
  if (!Array.isArray(terms)) return [];

  const sanitized = [];
  const seen = new Set();

  for (const item of terms) {
    if (!item || typeof item !== 'string') continue;
    const trimmed = item.trim();
    if (!trimmed) continue;

    if (trimmed.length > 64) {
      console.warn(`[Sarvam Keyterms] Discarded term exceeding 64 characters (${trimmed.length} chars): "${trimmed.slice(0, 30)}..."`);
      continue;
    }

    const lower = trimmed.toLowerCase();
    if (seen.has(lower)) continue;
    seen.add(lower);

    sanitized.push(trimmed);
    if (sanitized.length >= 50) break;
  }

  return sanitized;
}

/**
 * Maps UI/BCP-47 language selection to Sarvam Saaras v4 language_code.
 * Returns 'unknown' when automatic language detection is enabled.
 * @param {string} lang
 * @returns {string}
 */
export function mapLanguageToSarvamSTT(lang) {
  if (!lang) return 'unknown';
  const clean = lang.toLowerCase().trim();
  if (clean === 'auto' || clean === 'auto-detect' || clean === 'auto_detect' || clean === 'unknown') {
    return 'unknown';
  }
  if (clean.startsWith('te') || clean === 'telugu') return 'te-IN';
  if (clean.startsWith('hi') || clean === 'hindi') return 'hi-IN';
  if (clean.startsWith('en') || clean === 'english') return 'en-IN';
  if (clean.startsWith('ta') || clean === 'tamil') return 'ta-IN';
  if (clean.startsWith('kn') || clean === 'kannada') return 'kn-IN';
  if (clean.startsWith('ml') || clean === 'malayalam') return 'ml-IN';
  if (clean.startsWith('bn') || clean === 'bengali') return 'bn-IN';
  if (clean.startsWith('mr') || clean === 'marathi') return 'mr-IN';
  if (clean.startsWith('gu') || clean === 'gujarati') return 'gu-IN';
  if (clean.startsWith('pa') || clean === 'punjabi') return 'pa-IN';
  if (clean.startsWith('od') || clean.startsWith('or') || clean === 'odia') return 'od-IN';
  return 'unknown';
}

/**
 * Maps detected/selected language to BCP-47 target_language_code for Bulbul v4 Flash.
 * @param {string} lang
 * @returns {string}
 */
export function mapLanguageToSarvamTTS(lang) {
  const mapped = mapLanguageToSarvamSTT(lang);
  if (mapped === 'unknown') return 'en-IN';
  return mapped;
}

/**
 * Selects an appropriate conversational speaker persona for Bulbul v4 Flash.
 * @param {string} targetLang
 * @param {string} defaultSpeaker
 * @returns {string}
 */
export function getSpeakerForLanguage(targetLang, defaultSpeaker = 'shubh_enhi_ads') {
  if (process.env.SARVAM_TTS_SPEAKER && process.env.SARVAM_TTS_SPEAKER.trim()) {
    return process.env.SARVAM_TTS_SPEAKER.trim();
  }
  if (targetLang === 'hi-IN') return 'kavya_hi_conversational';
  if (targetLang === 'en-IN') return 'simran_en_customer';
  return defaultSpeaker || 'shubh_enhi_ads';
}

/**
 * Reads Sarvam AI configuration from environment variables.
 */
export function getSarvamConfig() {
  const apiKey = (process.env.SARVAM_API_KEY || '').trim();
  const isKeyConfigured = Boolean(apiKey && apiKey.length > 5 && !apiKey.includes('your_sarvam'));

  // Enforce safe STT mode: only 'codemix' or 'transcribe' (never 'translate')
  let sttMode = (process.env.SARVAM_STT_MODE || 'codemix').trim().toLowerCase();
  if (sttMode === 'translate') {
    sttMode = 'codemix';
  }

  return {
    isConfigured: isKeyConfigured,
    apiKey,
    sttEnabled: process.env.SARVAM_STT_ENABLED !== 'false' && isKeyConfigured,
    ttsEnabled: process.env.SARVAM_TTS_ENABLED !== 'false' && isKeyConfigured,
    sttModel: process.env.SARVAM_STT_MODEL || 'saaras:v4',
    sttMode,
    ttsModel: process.env.SARVAM_TTS_MODEL || 'bulbul:v4-flash',
    ttsSpeaker: process.env.SARVAM_TTS_SPEAKER || 'shubh_enhi_ads',
    ttsPace: parseFloat(process.env.SARVAM_TTS_PACE || '1.0') || 1.0
  };
}

/**
 * Public status helper (NEVER exposes API key)
 */
export function getVoiceEngineStatus() {
  const config = getSarvamConfig();
  return {
    provider: config.isConfigured ? 'sarvam' : 'browser_fallback',
    configured: config.isConfigured,
    stt_enabled: config.sttEnabled,
    tts_enabled: config.ttsEnabled,
    stt_model: config.sttModel,
    stt_mode: config.sttMode,
    tts_model: config.ttsModel,
    auto_detect: true,
    cache_entries: ttsCache.size,
    supported_languages: ['auto', 'te-IN', 'hi-IN', 'en-IN', 'ta-IN', 'kn-IN', 'ml-IN', 'bn-IN', 'mr-IN', 'gu-IN', 'pa-IN', 'od-IN']
  };
}

/**
 * Transcribe recorded audio with Sarvam AI Saaras v4
 * @param {Buffer} audioBuffer
 * @param {string} originalName
 * @param {string} mimeType
 * @param {string} selectedLanguage - 'auto' | 'te-IN' | 'hi-IN' | 'en-IN' | ...
 * @param {string[]} customKeyterms
 */
export async function transcribeWithSaaras(
  audioBuffer,
  originalName = 'intake.webm',
  mimeType = 'audio/webm',
  selectedLanguage = 'auto',
  customKeyterms = null
) {
  const config = getSarvamConfig();

  if (!config.sttEnabled) {
    const err = new Error('Sarvam STT is not configured or disabled. Use browser fallback.');
    err.fallback = true;
    throw err;
  }

  if (!audioBuffer || audioBuffer.length === 0) {
    throw new Error('Empty audio recording provided. Please speak into the microphone.');
  }

  const languageCode = mapLanguageToSarvamSTT(selectedLanguage);
  const validKeyterms = sanitizeSarvamKeyterms(customKeyterms || WAREHOUSE_KEYTERMS);

  const formData = new FormData();
  const audioBlob = new Blob([audioBuffer], { type: mimeType || 'audio/webm' });
  formData.append('file', audioBlob, originalName);
  formData.append('model', config.sttModel);
  formData.append('mode', config.sttMode);
  formData.append('language_code', languageCode);

  if (validKeyterms.length > 0) {
    formData.append('keyterms', JSON.stringify(validKeyterms));
  }

  console.log(
    `[Sarvam STT] Submitting audio (${audioBuffer.length} bytes, model: ${config.sttModel}, mode: ${config.sttMode}, lang: ${languageCode}, keyterms: ${validKeyterms.length})...`
  );

  let response;
  try {
    response = await fetch('https://api.sarvam.ai/speech-to-text', {
      method: 'POST',
      headers: {
        'api-subscription-key': config.apiKey
      },
      body: formData
    });
  } catch (networkErr) {
    throw new Error(`Network error reaching Sarvam AI STT: ${networkErr.message}`);
  }

  if (!response.ok) {
    const errorText = await response.text();
    let errorDetail = errorText;
    try {
      const errObj = JSON.parse(errorText);
      errorDetail = errObj.error?.message || errObj.detail || errObj.message || errorText;
      if (typeof errorDetail === 'object') {
        errorDetail = JSON.stringify(errorDetail);
      }
    } catch {}

    console.error(`[Sarvam STT Error] HTTP ${response.status}: ${errorDetail}`);

    if (response.status === 401 || response.status === 403) {
      throw new Error('Sarvam API key is invalid or unauthorized.');
    }
    if (response.status === 402 || response.status === 429) {
      throw new Error('Sarvam API credits exhausted or rate limit reached.');
    }
    if (response.status === 413 || /duration|30\s*sec|too\s*long/i.test(errorDetail)) {
      throw new Error('Recording exceeds the 30-second synchronous limit. Please keep recordings under 30 seconds.');
    }
    if (response.status === 415 || /format|codec|unsupported/i.test(errorDetail)) {
      throw new Error('Unsupported audio format. Please record using standard microphone WAV/WebM/MP3.');
    }

    throw new Error(`Sarvam Saaras transcription error (${response.status}): ${errorDetail}`);
  }

  const result = await response.json();
  const transcriptText = (result.transcript || '').trim();
  const detectedLang = result.language_code || (languageCode !== 'unknown' ? languageCode : 'en-IN');

  return {
    transcript: transcriptText,
    detected_language: detectedLang,
    selected_language: selectedLanguage,
    provider: 'sarvam_saaras_v4'
  };
}

/**
 * Synthesize natural speech with Sarvam Bulbul v4 Flash and decode base64 audio
 * @param {string} text
 * @param {string} language
 * @returns {Promise<{ buffer: Buffer, contentType: string }>}
 */
export async function synthesizeWithBulbul(text, language = 'en-IN') {
  const config = getSarvamConfig();

  if (!config.ttsEnabled) {
    const err = new Error('Sarvam TTS is not configured. Use browser speech synthesis.');
    err.fallback = true;
    throw err;
  }

  const cleanText = (text || '').trim();
  if (!cleanText) {
    throw new Error('Empty text provided for speech synthesis.');
  }

  const targetLang = mapLanguageToSarvamTTS(language);

  if (!BULBUL_V4_SUPPORTED_LANGUAGES.has(targetLang)) {
    const err = new Error(`Language "${targetLang}" is not supported by ${config.ttsModel}. Spoken playback unavailable.`);
    err.fallback = true;
    err.unsupportedLanguage = true;
    throw err;
  }

  // Bulbul v4 Flash allows up to 2500 characters per request
  const boundedText = cleanText.slice(0, 2500);
  const speaker = getSpeakerForLanguage(targetLang, config.ttsSpeaker);

  const cacheKey = crypto
    .createHash('sha256')
    .update(`${speaker}:${config.ttsModel}:${targetLang}:${boundedText}`)
    .digest('hex');

  if (ttsCache.has(cacheKey)) {
    console.log(`[Sarvam TTS] Cache hit for "${boundedText.slice(0, 30)}..."`);
    return ttsCache.get(cacheKey);
  }

  console.log(`[Sarvam TTS] Synthesizing "${boundedText.slice(0, 40)}..." (lang: ${targetLang}, speaker: ${speaker})...`);

  const callBulbul = async (chosenSpeaker) => {
    return fetch('https://api.sarvam.ai/text-to-speech', {
      method: 'POST',
      headers: {
        'api-subscription-key': config.apiKey,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        text: boundedText,
        target_language_code: targetLang,
        model: config.ttsModel,
        speaker: chosenSpeaker,
        pace: config.ttsPace,
        speech_sample_rate: 24000,
        output_audio_codec: 'mp3'
      })
    });
  };

  let response;
  try {
    response = await callBulbul(speaker);
    // If a specific persona is unavailable on the user's tier, retry once with default speaker
    if (response.status === 400 && speaker !== config.ttsSpeaker) {
      response = await callBulbul(config.ttsSpeaker);
    }
  } catch (networkErr) {
    const err = new Error(`Network error reaching Sarvam AI TTS: ${networkErr.message}`);
    err.fallback = true;
    throw err;
  }

  if (!response.ok) {
    const errorText = await response.text();
    let errorDetail = errorText;
    try {
      const errObj = JSON.parse(errorText);
      errorDetail = errObj.error?.message || errObj.detail || errObj.message || errorText;
    } catch {}

    console.error(`[Sarvam TTS Error] HTTP ${response.status}: ${errorDetail}`);
    const err = new Error(`Sarvam Bulbul TTS failed (${response.status}): ${errorDetail}`);
    err.fallback = true;
    throw err;
  }

  const result = await response.json();
  const base64Audio = Array.isArray(result.audios) && result.audios.length > 0 ? result.audios[0] : null;

  if (!base64Audio) {
    const err = new Error('Sarvam TTS returned an empty audio payload.');
    err.fallback = true;
    throw err;
  }

  const buffer = Buffer.from(base64Audio, 'base64');
  // Detect WAV ('RIFF') vs MP3 header
  const isWav = buffer.length >= 4 && buffer.slice(0, 4).toString('ascii') === 'RIFF';
  const contentType = isWav ? 'audio/wav' : 'audio/mpeg';

  const cachedEntry = { buffer, contentType };
  if (ttsCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = ttsCache.keys().next().value;
    ttsCache.delete(oldestKey);
  }
  ttsCache.set(cacheKey, cachedEntry);

  return cachedEntry;
}
