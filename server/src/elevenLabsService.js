import crypto from 'crypto';

/**
 * DICHO ElevenLabs Voice Engine Service
 * Provides Speech-to-Text (Scribe v3) and Natural Text-to-Speech (eleven_multilingual_v2)
 * with audio caching, rate-limit protection, and zero-cost fallback support.
 */

// In-memory TTS audio cache: hash(voiceId + modelId + text) -> { buffer, contentType, timestamp }
const ttsCache = new Map();
const MAX_CACHE_ENTRIES = 120;

// Standard warehouse vocabulary for domain biasing
// Every term strictly conforms to: length <= 50, word count <= 5, no unsupported characters (<>{}[\]\)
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
  'KRBL'
];

/**
 * Sanitizes and validates keyterms before sending to ElevenLabs Scribe API.
 * - Max 50 characters per keyterm
 * - Max 5 words per keyterm
 * - Removes invalid characters (<, >, {, }, [, ], \)
 * - Filters empty, null, or excessively long strings
 * - Removes duplicates (case-insensitive)
 * @param {string[]} terms
 * @returns {string[]} Validated terms under 50 characters
 */
export function sanitizeAndValidateKeyterms(terms) {
  if (!Array.isArray(terms)) return [];

  const sanitized = [];
  const seen = new Set();
  const invalidCharsRegex = /[<>{}[\]\\]/;

  for (const item of terms) {
    if (!item || typeof item !== 'string') continue;
    const trimmed = item.trim();
    if (!trimmed) continue;

    // Check 50 character limit
    if (trimmed.length > 50) {
      console.warn(`[ElevenLabs Keyterms] Discarded term exceeding 50 characters (${trimmed.length} chars): "${trimmed.slice(0, 30)}..."`);
      continue;
    }

    // Check 5 words limit
    const words = trimmed.split(/\s+/).filter(Boolean);
    if (words.length > 5) {
      console.warn(`[ElevenLabs Keyterms] Discarded term exceeding 5 words (${words.length} words): "${trimmed}"`);
      continue;
    }

    // Check invalid characters
    if (invalidCharsRegex.test(trimmed)) {
      console.warn(`[ElevenLabs Keyterms] Discarded term with unsupported characters: "${trimmed}"`);
      continue;
    }

    const lower = trimmed.toLowerCase();
    if (seen.has(lower)) continue;
    seen.add(lower);

    sanitized.push(trimmed);
  }

  return sanitized;
}

/**
 * Maps input language code to standard ISO 639-1 format accepted by ElevenLabs Scribe v3.
 * Returns null for 'auto' / 'auto-detect' to let Scribe automatically detect the spoken language.
 * @param {string} lang - 'te-IN' | 'hi-IN' | 'en-IN' | 'auto'
 * @returns {string|null} - 'te' | 'hi' | 'en' | null
 */
export function mapLanguageToScribe(lang) {
  if (!lang) return null;
  const clean = lang.toLowerCase().trim();
  if (clean === 'auto' || clean === 'auto-detect' || clean === 'auto_detect') return null;
  if (clean.startsWith('te') || clean === 'tel' || clean === 'telugu') return 'te';
  if (clean.startsWith('hi') || clean === 'hin' || clean === 'hindi') return 'hi';
  if (clean.startsWith('en') || clean === 'eng' || clean === 'english') return 'en';
  return 'en';
}

// Configurable settings from environment
export function getElevenLabsConfig() {
  const apiKey = (process.env.ELEVENLABS_API_KEY || '').trim();
  const isKeyConfigured = Boolean(apiKey && apiKey.length > 5 && !apiKey.includes('your_elevenlabs'));

  return {
    isConfigured: isKeyConfigured,
    apiKey,
    sttEnabled: process.env.ELEVENLABS_STT_ENABLED !== 'false' && isKeyConfigured,
    ttsEnabled: process.env.ELEVENLABS_TTS_ENABLED !== 'false' && isKeyConfigured,
    sttModelId: process.env.ELEVENLABS_STT_MODEL_ID || 'scribe_v3',
    ttsModelId: process.env.ELEVENLABS_TTS_MODEL_ID || 'eleven_multilingual_v2',
    defaultVoiceId: process.env.ELEVENLABS_TTS_VOICE_ID || '21m00Tcm4TlvDq8ikWAM', // Rachel
    voiceIdEn: process.env.ELEVENLABS_TTS_VOICE_ID_EN || process.env.ELEVENLABS_TTS_VOICE_ID || '21m00Tcm4TlvDq8ikWAM',
    voiceIdHi: process.env.ELEVENLABS_TTS_VOICE_ID_HI || process.env.ELEVENLABS_TTS_VOICE_ID || '21m00Tcm4TlvDq8ikWAM',
    voiceIdTe: process.env.ELEVENLABS_TTS_VOICE_ID_TE || process.env.ELEVENLABS_TTS_VOICE_ID || '21m00Tcm4TlvDq8ikWAM',
    outputFormat: process.env.ELEVENLABS_TTS_OUTPUT_FORMAT || 'mp3_44100_128'
  };
}

// Public status endpoint helper (NEVER exposes API key)
export function getVoiceEngineStatus() {
  const config = getElevenLabsConfig();
  return {
    provider: config.isConfigured ? 'elevenlabs' : 'browser_fallback',
    configured: config.isConfigured,
    stt_enabled: config.sttEnabled,
    tts_enabled: config.ttsEnabled,
    stt_model: config.sttModelId,
    tts_model: config.ttsModelId,
    cache_entries: ttsCache.size,
    supported_languages: ['te-IN', 'hi-IN', 'en-IN', 'auto']
  };
}

/**
 * Transcribe recorded audio with ElevenLabs Scribe v3
 * @param {Buffer} audioBuffer - Binary audio file data
 * @param {string} originalName - Original filename (e.g. recording.webm)
 * @param {string} mimeType - e.g. audio/webm or audio/wav
 * @param {string} selectedLanguage - te-IN | hi-IN | en-IN | auto
 * @param {string[]} customKeyterms - Optional custom warehouse vocabulary
 */
export async function transcribeWithScribe(
  audioBuffer,
  originalName = 'audio.webm',
  mimeType = 'audio/webm',
  selectedLanguage = 'en-IN',
  customKeyterms = null
) {
  const config = getElevenLabsConfig();

  if (!config.sttEnabled) {
    throw new Error('ElevenLabs STT is not configured or disabled. Use browser fallback.');
  }

  const scribeLang = mapLanguageToScribe(selectedLanguage);

  // Build FormData with the audio blob
  const formData = new FormData();
  const audioBlob = new Blob([audioBuffer], { type: mimeType });
  formData.append('file', audioBlob, originalName);
  formData.append('model_id', config.sttModelId);

  // If specific language is provided, pass ISO 639-1 code; otherwise let Scribe v3 auto-detect
  if (scribeLang) {
    formData.append('language_code', scribeLang);
  }

  // Format numbers as digits for logistics calculations
  formData.append('numbers_format', 'digits');
  formData.append('tag_audio_events', 'false');
  formData.append('num_speakers', '1');

  // Sanitize and validate warehouse keyterms
  const rawTerms = customKeyterms || WAREHOUSE_KEYTERMS;
  const validKeyterms = sanitizeAndValidateKeyterms(rawTerms);

  // Only append keyterms if valid terms under 50 characters exist
  // Repeat field individually as required by multipart form data
  if (validKeyterms.length > 0) {
    for (const term of validKeyterms) {
      formData.append('keyterms', term);
    }
  }

  console.log(`[ElevenLabs STT] Submitting audio (${audioBuffer.length} bytes, lang: ${scribeLang || 'auto'}, keyterms: ${validKeyterms.length})...`);

  const response = await fetch('https://api.elevenlabs.io/v1/speech-to-text', {
    method: 'POST',
    headers: {
      'xi-api-key': config.apiKey
    },
    body: formData
  });

  if (!response.ok) {
    const errorText = await response.text();
    let errorDetail = errorText;
    try {
      const errObj = JSON.parse(errorText);
      errorDetail = errObj.detail?.message || errObj.detail || errObj.message || errorText;
      if (typeof errorDetail === 'object') {
        errorDetail = JSON.stringify(errorDetail);
      }
    } catch {}

    console.error(`[ElevenLabs STT Error] HTTP ${response.status}: ${errorDetail}`);

    if (response.status === 401) {
      throw new Error('ElevenLabs API key is invalid or expired.');
    } else if (response.status === 429) {
      throw new Error('ElevenLabs API rate limit reached or quota exhausted.');
    }
    throw new Error(`ElevenLabs Scribe transcription error (${response.status}): ${errorDetail}`);
  }

  const result = await response.json();
  const transcriptText = (result.text || '').trim();

  return {
    transcript: transcriptText,
    detected_language: result.language_code || scribeLang || 'en',
    selected_language: selectedLanguage,
    words: result.words || [],
    confidence: result.language_probability || 1.0,
    provider: 'elevenlabs_scribe_v3'
  };
}

/**
 * Synthesize speech with ElevenLabs multilingual TTS with caching and Telugu verification
 * @param {string} text - Text to speak
 * @param {string} language - te-IN | hi-IN | en-IN
 */
export async function synthesizeSpeech(text, language = 'en-IN') {
  const config = getElevenLabsConfig();

  if (!config.ttsEnabled) {
    const err = new Error('ElevenLabs TTS is not configured. Use browser speech synthesis.');
    err.fallback = true;
    throw err;
  }

  const cleanText = text.trim();
  if (!cleanText) {
    throw new Error('Empty text provided for speech synthesis');
  }

  // Critical requirement: Verify if Telugu is requested on eleven_multilingual_v2
  // eleven_multilingual_v2 does not support Telugu. Signal explicit fallback to browser Telugu voice!
  const isTelugu = language.startsWith('te') || language === 'tel' || /[\u0C00-\u0C7F]/.test(cleanText);
  if (isTelugu && config.ttsModelId === 'eleven_multilingual_v2') {
    const err = new Error('Telugu is not supported on eleven_multilingual_v2. Fallback to browser Telugu voice.');
    err.fallback = true;
    err.language = 'te-IN';
    throw err;
  }

  // Determine appropriate voice ID by language
  let voiceId = config.defaultVoiceId;
  if (language.startsWith('hi') || language === 'hin') {
    voiceId = config.voiceIdHi || config.defaultVoiceId;
  } else if (language.startsWith('en') || language === 'eng') {
    voiceId = config.voiceIdEn || config.defaultVoiceId;
  }

  // Check cache to protect ₹0 budget and avoid duplicate API calls
  const cacheKey = crypto
    .createHash('sha256')
    .update(`${voiceId}:${config.ttsModelId}:${cleanText}`)
    .digest('hex');

  if (ttsCache.has(cacheKey)) {
    console.log(`[ElevenLabs TTS] Cache hit for "${cleanText.slice(0, 30)}..."`);
    return ttsCache.get(cacheKey);
  }

  console.log(`[ElevenLabs TTS] Synthesizing "${cleanText.slice(0, 40)}..." (voice: ${voiceId})...`);

  const response = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`, {
    method: 'POST',
    headers: {
      'xi-api-key': config.apiKey,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      text: cleanText,
      model_id: config.ttsModelId,
      voice_settings: {
        stability: 0.55,
        similarity_boost: 0.75,
        style: 0.0,
        use_speaker_boost: true
      }
    })
  });

  if (!response.ok) {
    const errorText = await response.text();
    let errorDetail = errorText;
    try {
      const errObj = JSON.parse(errorText);
      errorDetail = errObj.detail?.message || errObj.message || errorText;
    } catch {}

    console.error(`[ElevenLabs TTS Error] HTTP ${response.status}: ${errorDetail}`);
    const err = new Error(`ElevenLabs TTS failed (${response.status}): ${errorDetail}`);
    err.fallback = true;
    throw err;
  }

  const arrayBuffer = await response.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);

  // Store in cache
  if (ttsCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = ttsCache.keys().next().value;
    ttsCache.delete(oldestKey);
  }
  ttsCache.set(cacheKey, buffer);

  return buffer;
}
