import crypto from 'crypto';

/**
 * DICHO ElevenLabs Voice Engine Service
 * Provides Speech-to-Text (Scribe v3) and Natural Text-to-Speech (eleven_multilingual_v2)
 * with audio caching, rate-limit protection, and zero-cost fallback support.
 */

// In-memory TTS audio cache: hash(voiceId + modelId + text) -> { buffer, contentType, timestamp }
const ttsCache = new Map();
const MAX_CACHE_ENTRIES = 120;

// Language code mapping for ElevenLabs Scribe v3
// Scribe v3 accepts ISO 639-3 or ISO 639-1 language codes
export function mapLanguageToScribe(lang) {
  if (!lang) return 'eng';
  const clean = lang.toLowerCase().trim();
  if (clean.startsWith('te') || clean === 'tel' || clean === 'telugu') return 'tel';
  if (clean.startsWith('hi') || clean === 'hin' || clean === 'hindi') return 'hin';
  return 'eng';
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
    defaultVoiceId: process.env.ELEVENLABS_TTS_VOICE_ID || '21m00Tcm4TlvDq8ikWAM', // Rachel (clear, natural)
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
    supported_languages: ['te-IN', 'hi-IN', 'en-IN']
  };
}

/**
 * Transcribe recorded audio with ElevenLabs Scribe v3
 * @param {Buffer} audioBuffer - Binary audio file data
 * @param {string} originalName - Original filename (e.g. recording.webm)
 * @param {string} mimeType - e.g. audio/webm or audio/wav
 * @param {string} selectedLanguage - te-IN | hi-IN | en-IN
 */
export async function transcribeWithScribe(audioBuffer, originalName = 'audio.webm', mimeType = 'audio/webm', selectedLanguage = 'en-IN') {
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
  formData.append('language_code', scribeLang);
  formData.append('tag_audio_events', 'false');
  formData.append('num_speakers', '1');

  // Warehouse keyterms to improve domain precision
  formData.append('keyterms', JSON.stringify([
    'waffle t-shirts', 'consignment', 'short shipment', 'damaged', 'expected quantity',
    'received quantity', 'missing quantity', 'Vardhman', 'KRBL', 'boxes', 'cartons', 'pieces'
  ]));

  console.log(`[ElevenLabs STT] Sending audio (${audioBuffer.length} bytes) to Scribe v3 with lang: ${scribeLang}...`);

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
      errorDetail = errObj.detail?.message || errObj.message || errorText;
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
    detected_language: result.language_code || scribeLang,
    selected_language: selectedLanguage,
    words: result.words || [],
    confidence: result.language_probability || 1.0,
    provider: 'elevenlabs_scribe_v3'
  };
}

/**
 * Synthesize speech with ElevenLabs multilingual TTS with caching
 * @param {string} text - Text to speak
 * @param {string} language - te-IN | hi-IN | en-IN
 */
export async function synthesizeSpeech(text, language = 'en-IN') {
  const config = getElevenLabsConfig();

  if (!config.ttsEnabled) {
    throw new Error('ElevenLabs TTS is not configured. Use browser speech synthesis.');
  }

  const cleanText = text.trim();
  if (!cleanText) {
    throw new Error('Empty text provided for speech synthesis');
  }

  // Determine appropriate voice ID by language
  const scribeLang = mapLanguageToScribe(language);
  let voiceId = config.defaultVoiceId;
  if (scribeLang === 'tel' && config.voiceIdTe) voiceId = config.voiceIdTe;
  else if (scribeLang === 'hin' && config.voiceIdHi) voiceId = config.voiceIdHi;
  else if (scribeLang === 'eng' && config.voiceIdEn) voiceId = config.voiceIdEn;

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
    if (response.status === 401) {
      throw new Error('Invalid ElevenLabs API key for TTS.');
    } else if (response.status === 429) {
      throw new Error('ElevenLabs quota exhausted or rate limit reached.');
    }
    throw new Error(`ElevenLabs TTS failed (${response.status}): ${errorDetail}`);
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
