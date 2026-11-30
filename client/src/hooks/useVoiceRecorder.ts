import { useState, useRef, useEffect, useCallback } from 'react';

/**
 * Explicit, well-defined voice states as specified:
 * - idle: Microphone ready for initial intake
 * - recording: Microphone active, streaming audio
 * - transcribing: Submitting audio to Saaras v4 STT
 * - extracting: Parsing shipment details and context retention
 * - responding: Preparing assistant message and speech
 * - speaking: Playing Sarvam Bulbul v4 Flash audio response
 * - awaiting_user: Waiting for user to press microphone for follow-up answer
 * - error: Recoverable error state, resets to actionable state
 */
export type VoiceState =
  | 'idle'
  | 'recording'
  | 'transcribing'
  | 'extracting'
  | 'responding'
  | 'speaking'
  | 'awaiting_user'
  | 'error';

export interface VoiceRecorderOptions {
  language: string; // 'auto' | 'te-IN' | 'hi-IN' | 'en-IN'
  onTranscriptReady?: (transcript: string, detectedLang?: string) => Promise<void> | void;
  onError?: (errorMsg: string) => void;
}

export function useVoiceRecorder({
  language = 'auto',
  onTranscriptReady,
  onError
}: VoiceRecorderOptions) {
  const [state, setState] = useState<VoiceState>('idle');
  const [audioLevel, setAudioLevel] = useState<number>(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [recordingDuration, setRecordingDuration] = useState<number>(0);
  const [isSpeaking, setIsSpeaking] = useState<boolean>(false);

  const mediaStreamRef = useRef<MediaStream | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const animationFrameRef = useRef<number | null>(null);
  const timerIntervalRef = useRef<any>(null);
  const currentAudioElementRef = useRef<HTMLAudioElement | null>(null);
  const recordingStartTimeRef = useRef<number>(0);
  const isSubmittingRef = useRef<boolean>(false);

  // Stop any active audio playback immediately (safe interruption)
  const stopPlayback = useCallback(() => {
    if (currentAudioElementRef.current) {
      try {
        currentAudioElementRef.current.pause();
        currentAudioElementRef.current.currentTime = 0;
      } catch {}
      currentAudioElementRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {}
    }
    setIsSpeaking(false);
  }, []);

  // Audio Analyser for live reactive waveform visualization
  const startAnalyser = (stream: MediaStream) => {
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      audioContextRef.current = ctx;

      const analyser = ctx.createAnalyser();
      analyser.fftSize = 64;
      analyser.smoothingTimeConstant = 0.5;
      analyserRef.current = analyser;

      const source = ctx.createMediaStreamSource(stream);
      source.connect(analyser);

      const bufferLength = analyser.frequencyBinCount;
      const dataArray = new Uint8Array(bufferLength);

      const updateVolume = () => {
        if (!analyserRef.current) return;
        analyserRef.current.getByteFrequencyData(dataArray);

        let sum = 0;
        for (let i = 0; i < bufferLength; i++) {
          sum += dataArray[i];
        }
        const avg = sum / bufferLength;
        const normalized = Math.min(1, avg / 70);
        setAudioLevel(normalized);

        animationFrameRef.current = requestAnimationFrame(updateVolume);
      };

      updateVolume();
    } catch (e) {
      console.warn('AudioAnalyser setup warning:', e);
    }
  };

  const stopAnalyser = () => {
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }
    if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
      audioContextRef.current.close().catch(() => {});
      audioContextRef.current = null;
    }
    setAudioLevel(0);
  };

  // Safe hardware and track release
  const cleanupHardwareTracks = () => {
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch {}
      });
      mediaStreamRef.current = null;
    }
    stopAnalyser();
  };

  // Start Real Audio Recording
  const startRecording = async () => {
    if (isSubmittingRef.current) {
      return;
    }

    // 1. If audio is speaking, safely interrupt playback immediately
    stopPlayback();

    // 2. Clean up any lingering hardware or recording state
    cleanupHardwareTracks();
    if (timerIntervalRef.current) {
      clearInterval(timerIntervalRef.current);
      timerIntervalRef.current = null;
    }

    setErrorMessage(null);
    audioChunksRef.current = [];
    setRecordingDuration(0);

    try {
      // 3. Request microphone access
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true
        }
      });
      mediaStreamRef.current = stream;

      // 4. Start Analyser for waveform
      startAnalyser(stream);

      // 5. Select supported MIME type
      let mimeType = 'audio/webm;codecs=opus';
      if (!MediaRecorder.isTypeSupported(mimeType)) {
        mimeType = 'audio/webm';
        if (!MediaRecorder.isTypeSupported(mimeType)) {
          mimeType = 'audio/ogg;codecs=opus';
          if (!MediaRecorder.isTypeSupported(mimeType)) {
            mimeType = '';
          }
        }
      }

      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      recorder.onstart = () => {
        recordingStartTimeRef.current = Date.now();
        setState('recording');
        // Timer for duration, automatically stopping at 29s to respect 30s synchronous REST limit
        timerIntervalRef.current = setInterval(() => {
          setRecordingDuration((prev) => {
            if (prev >= 29) {
              if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
                mediaRecorderRef.current.stop();
              }
              return 30;
            }
            return prev + 1;
          });
        }, 1000);
      };

      recorder.start(250);
    } catch (err: any) {
      console.error('Microphone recording error:', err);
      cleanupHardwareTracks();
      setState('error');
      const msg = err.name === 'NotAllowedError'
        ? 'Microphone permission was denied. Please allow microphone access in your browser.'
        : `Could not access microphone: ${err.message || 'Unknown error'}`;
      setErrorMessage(msg);
      if (onError) onError(msg);
    }
  };

  // Stop Recording and Process with Saaras v4
  const stopRecording = useCallback(async () => {
    if (isSubmittingRef.current) {
      return;
    }

    if (timerIntervalRef.current) {
      clearInterval(timerIntervalRef.current);
      timerIntervalRef.current = null;
    }

    const recorder = mediaRecorderRef.current;
    if (!recorder || recorder.state === 'inactive') {
      cleanupHardwareTracks();
      setState((prev) => (prev === 'recording' ? 'awaiting_user' : prev));
      return;
    }

    isSubmittingRef.current = true;
    setState('transcribing');

    return new Promise<void>((resolve) => {
      recorder.onstop = async () => {
        // Release hardware mic tracks immediately
        cleanupHardwareTracks();

        const chunks = audioChunksRef.current;
        audioChunksRef.current = [];
        const elapsedMs = Date.now() - (recordingStartTimeRef.current || Date.now());

        const audioBlob = new Blob(chunks, {
          type: recorder.mimeType || 'audio/webm'
        });

        // Guard against empty or ultra-short aborted recordings (header-only blobs)
        if (chunks.length === 0 || audioBlob.size === 0 || (elapsedMs < 250 && audioBlob.size < 200)) {
          isSubmittingRef.current = false;
          setState('awaiting_user');
          setErrorMessage('Recording was too short or empty. Tap the microphone and speak clearly.');
          resolve();
          return;
        }

        try {
          setState('transcribing');
          console.log(`[VoiceRecorder] Uploading audio recording (${audioBlob.size} bytes, ${elapsedMs}ms)...`);

          const formData = new FormData();
          formData.append('audio', audioBlob, 'intake.webm');
          formData.append('language', language);

          const response = await fetch('/api/voice/transcribe', {
            method: 'POST',
            body: formData
          });

          if (response.ok) {
            const data = await response.json();
            if (data.transcript && data.transcript.trim()) {
              setState('extracting');
              if (onTranscriptReady) {
                await onTranscriptReady(data.transcript.trim(), data.detected_language);
              }
            } else {
              setState('awaiting_user');
              setErrorMessage('No speech detected. Please tap the microphone and speak again.');
            }
          } else if (response.status === 503) {
            console.log('[VoiceRecorder] Sarvam AI STT not configured on server.');
            setErrorMessage('Sarvam AI API key is not configured on this server. Add SARVAM_API_KEY in Vercel Environment Variables and redeploy, or use manual input / demo chips.');
            setState('awaiting_user');
          } else {
            const errData = await response.json().catch(() => ({}));
            throw new Error(errData.message || 'Audio transcription failed');
          }
        } catch (err: any) {
          console.error('Transcription error:', err);
          setState('error');
          setErrorMessage(err.message || 'Failed to process voice recording');
          if (onError) onError(err.message);
        } finally {
          isSubmittingRef.current = false;
          resolve();
        }
      };

      try {
        recorder.stop();
      } catch (e) {
        cleanupHardwareTracks();
        isSubmittingRef.current = false;
        setState('awaiting_user');
        resolve();
      }
    });
  }, [language, onTranscriptReady, onError]);

  // Cancel Recording
  const cancelRecording = () => {
    if (timerIntervalRef.current) {
      clearInterval(timerIntervalRef.current);
      timerIntervalRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch {}
    }
    cleanupHardwareTracks();
    audioChunksRef.current = [];
    setRecordingDuration(0);
    setState('idle');
  };

  // Play natural speech response (Sarvam Bulbul v4 Flash TTS with browser SpeechSynthesis fallback)
  const playAssistantSpeech = async (text: string, lang = language): Promise<void> => {
    if (!text || !text.trim()) {
      setState('awaiting_user');
      return;
    }

    // Stop any existing playing audio
    stopPlayback();

    setIsSpeaking(true);
    setState('speaking');

    try {
      // 1. Try Sarvam Bulbul v4 Flash TTS via backend
      const response = await fetch('/api/voice/speak', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, language: lang })
      });

      if (response.ok) {
        const blob = await response.blob();
        const audioUrl = URL.createObjectURL(blob);
        const audio = new Audio(audioUrl);
        currentAudioElementRef.current = audio;

        await new Promise<void>((resolve) => {
          audio.onended = () => {
            setIsSpeaking(false);
            setState('awaiting_user');
            URL.revokeObjectURL(audioUrl);
            currentAudioElementRef.current = null;
            resolve();
          };
          audio.onerror = () => {
            setIsSpeaking(false);
            setState('awaiting_user');
            URL.revokeObjectURL(audioUrl);
            currentAudioElementRef.current = null;
            resolve();
          };

          audio.play().catch((playErr) => {
            console.warn('Audio play autoplay restriction:', playErr);
            setIsSpeaking(false);
            setState('awaiting_user');
            resolve();
          });
        });
        return;
      }
    } catch (err) {
      console.warn('Cloud TTS error, trying browser SpeechSynthesis fallback:', err);
    }

    // 2. Free Fallback: Browser SpeechSynthesis
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      await new Promise<void>((resolve) => {
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.lang = lang === 'auto' ? 'en-IN' : lang;
        utterance.rate = 1.0;

        const voices = window.speechSynthesis.getVoices();
        const matchingVoice = voices.find((v) => v.lang.startsWith(utterance.lang.split('-')[0])) || voices[0];
        if (matchingVoice) utterance.voice = matchingVoice;

        utterance.onend = () => {
          setIsSpeaking(false);
          setState('awaiting_user');
          resolve();
        };
        utterance.onerror = () => {
          setIsSpeaking(false);
          setState('awaiting_user');
          resolve();
        };

        window.speechSynthesis.speak(utterance);
      });
    } else {
      setIsSpeaking(false);
      setState('awaiting_user');
    }
  };

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      cancelRecording();
      stopPlayback();
    };
  }, []);

  return {
    state,
    setState,
    audioLevel,
    recordingDuration,
    errorMessage,
    isSpeaking,
    startRecording,
    stopRecording,
    cancelRecording,
    playAssistantSpeech,
    stopPlayback
  };
}
