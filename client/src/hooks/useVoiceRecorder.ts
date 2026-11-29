import { useState, useRef, useEffect, useCallback } from 'react';

export type VoiceState =
  | 'idle'
  | 'requesting_permission'
  | 'listening'
  | 'recording'
  | 'uploading'
  | 'transcribing'
  | 'extracting'
  | 'clarification_required'
  | 'ready_for_review'
  | 'saving'
  | 'saved'
  | 'error';

export interface VoiceRecorderOptions {
  language: string; // 'te-IN' | 'hi-IN' | 'en-IN'
  onTranscriptReady?: (transcript: string, detectedLang?: string) => void;
  onError?: (errorMsg: string) => void;
}

export function useVoiceRecorder({
  language = 'en-IN',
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

  // Start Real Audio Recording
  const startRecording = async () => {
    setErrorMessage(null);
    setState('requesting_permission');
    audioChunksRef.current = [];
    setRecordingDuration(0);

    try {
      // 1. Request real microphone access
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true
        }
      });
      mediaStreamRef.current = stream;

      // 2. Start Analyser
      startAnalyser(stream);

      // 3. Determine supported MIME type
      let mimeType = 'audio/webm;codecs=opus';
      if (!MediaRecorder.isTypeSupported(mimeType)) {
        mimeType = 'audio/webm';
        if (!MediaRecorder.isTypeSupported(mimeType)) {
          mimeType = 'audio/ogg;codecs=opus';
          if (!MediaRecorder.isTypeSupported(mimeType)) {
            mimeType = ''; // Let browser choose default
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
        setState('listening');
        // Timer for recording duration (enforce 30s synchronous REST limit safely)
        timerIntervalRef.current = setInterval(() => {
          setRecordingDuration((prev) => {
            if (prev >= 29) {
              // Automatically stop at 29s to respect 30s synchronous limit
              if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
                mediaRecorderRef.current.stop();
              }
              return 30;
            }
            return prev + 1;
          });
        }, 1000);
      };

      recorder.start(250); // Collect in 250ms chunks
    } catch (err: any) {
      console.error('Microphone recording error:', err);
      stopAnalyser();
      setState('error');
      const msg = err.name === 'NotAllowedError'
        ? 'Microphone permission was denied. Please allow microphone permissions or use manual transcript entry.'
        : `Could not access microphone: ${err.message || 'Unknown error'}`;
      setErrorMessage(msg);
      if (onError) onError(msg);
    }
  };

  // Stop Recording and Upload to Backend Scribe v3
  const stopRecording = useCallback(async () => {
    if (timerIntervalRef.current) {
      clearInterval(timerIntervalRef.current);
      timerIntervalRef.current = null;
    }

    const recorder = mediaRecorderRef.current;
    if (!recorder || recorder.state === 'inactive') return;

    setState('uploading');

    return new Promise<void>((resolve) => {
      recorder.onstop = async () => {
        // Release hardware mic tracks immediately
        if (mediaStreamRef.current) {
          mediaStreamRef.current.getTracks().forEach((track) => track.stop());
          mediaStreamRef.current = null;
        }
        stopAnalyser();

        const audioBlob = new Blob(audioChunksRef.current, {
          type: recorder.mimeType || 'audio/webm'
        });

        if (audioBlob.size === 0) {
          setState('idle');
          resolve();
          return;
        }

        try {
          setState('transcribing');
          console.log(`[VoiceRecorder] Uploading audio recording (${audioBlob.size} bytes)...`);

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
              if (onTranscriptReady) {
                onTranscriptReady(data.transcript.trim(), data.detected_language);
              }
              setState('extracting');
            } else {
              setState('error');
              setErrorMessage('No speech was detected in the recording. Please try speaking again.');
            }
          } else if (response.status === 503) {
            // Sarvam STT not configured -> fall back gracefully
            console.log('[VoiceRecorder] Cloud voice STT unavailable, using browser fallback.');
            setErrorMessage('Voice service unavailable (API key not configured). Please use manual transcript input or demo scenarios.');
            setState('idle');
          } else {
            const errData = await response.json().catch(() => ({}));
            throw new Error(errData.message || 'Audio transcription failed');
          }
        } catch (err: any) {
          console.error('Upload / Transcription error:', err);
          setState('error');
          setErrorMessage(err.message || 'Failed to process voice recording');
          if (onError) onError(err.message);
        } finally {
          resolve();
        }
      };

      recorder.stop();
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
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
    }
    stopAnalyser();
    audioChunksRef.current = [];
    setRecordingDuration(0);
    setState('idle');
  };

  // Play natural speech response (Sarvam Bulbul v4 Flash TTS with browser SpeechSynthesis fallback)
  const playAssistantSpeech = async (text: string, lang = language) => {
    if (!text || !text.trim()) return;

    // Stop any existing playing audio
    if (currentAudioElementRef.current) {
      currentAudioElementRef.current.pause();
      currentAudioElementRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }

    setIsSpeaking(true);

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

        audio.onended = () => {
          setIsSpeaking(false);
          URL.revokeObjectURL(audioUrl);
          currentAudioElementRef.current = null;
        };
        audio.onerror = () => {
          setIsSpeaking(false);
          URL.revokeObjectURL(audioUrl);
          currentAudioElementRef.current = null;
        };

        await audio.play();
        return;
      }
    } catch (err) {
      console.warn('Cloud TTS unavailable, using browser SpeechSynthesis fallback:', err);
    }

    // 2. Free Fallback: Browser SpeechSynthesis
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = lang;
      utterance.rate = 1.0;

      const voices = window.speechSynthesis.getVoices();
      const matchingVoice = voices.find((v) => v.lang.startsWith(lang.split('-')[0])) || voices[0];
      if (matchingVoice) utterance.voice = matchingVoice;

      utterance.onend = () => setIsSpeaking(false);
      utterance.onerror = () => setIsSpeaking(false);

      window.speechSynthesis.speak(utterance);
    } else {
      setIsSpeaking(false);
    }
  };

  const stopPlayback = () => {
    if (currentAudioElementRef.current) {
      currentAudioElementRef.current.pause();
      currentAudioElementRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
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
