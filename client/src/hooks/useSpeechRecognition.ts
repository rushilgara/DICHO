import { useState, useEffect, useRef, useCallback } from 'react';

export type SpeechState =
  | 'idle'
  | 'requesting_permission'
  | 'listening'
  | 'transcribing'
  | 'processing'
  | 'needs_clarification'
  | 'ready_for_review'
  | 'saved'
  | 'error';

export interface SpeechRecognitionOptions {
  language?: string; // 'en-IN' | 'hi-IN' | 'te-IN'
  continuous?: boolean;
  onTranscriptChange?: (text: string, isFinal: boolean) => void;
  onStateChange?: (state: SpeechState) => void;
}

export function useSpeechRecognition({
  language = 'en-IN',
  continuous = true,
  onTranscriptChange,
  onStateChange
}: SpeechRecognitionOptions = {}) {
  const [isSupported, setIsSupported] = useState<boolean>(true);
  const [state, setState] = useState<SpeechState>('idle');
  const [transcript, setTranscript] = useState<string>('');
  const [interimTranscript, setInterimTranscript] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [audioLevel, setAudioLevel] = useState<number>(0);

  const recognitionRef = useRef<any>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const animationFrameRef = useRef<number | null>(null);
  const finalTranscriptAccumulator = useRef<string>('');

  // Check browser support on mount
  useEffect(() => {
    const SpeechRecognitionAPI =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognitionAPI) {
      setIsSupported(false);
      setErrorMessage('Speech Recognition is not natively supported by this browser. Please use Google Chrome, Edge, or use the manual transcript input.');
    }
  }, []);

  const updateState = useCallback(
    (newState: SpeechState) => {
      setState(newState);
      if (onStateChange) onStateChange(newState);
    },
    [onStateChange]
  );

  // Audio analyser for real live waveform visualization
  const startAudioAnalyser = async (stream: MediaStream) => {
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      const audioCtx = new AudioCtx();
      audioContextRef.current = audioCtx;

      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 64;
      analyserRef.current = analyser;

      const source = audioCtx.createMediaStreamSource(stream);
      source.connect(analyser);

      const bufferLength = analyser.frequencyBinCount;
      const dataArray = new Uint8Array(bufferLength);

      const checkVolume = () => {
        if (!analyserRef.current) return;
        analyserRef.current.getByteFrequencyData(dataArray);

        let sum = 0;
        for (let i = 0; i < bufferLength; i++) {
          sum += dataArray[i];
        }
        const average = sum / bufferLength;
        // Normalize 0 to 1
        const normalized = Math.min(1, average / 80);
        setAudioLevel(normalized);

        animationFrameRef.current = requestAnimationFrame(checkVolume);
      };

      checkVolume();
    } catch (e) {
      console.warn('AudioAnalyser initialization warning:', e);
    }
  };

  const stopAudioAnalyser = () => {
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

  // Start Voice Recording
  const startListening = async () => {
    setErrorMessage(null);
    updateState('requesting_permission');

    const SpeechRecognitionAPI =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (!SpeechRecognitionAPI) {
      updateState('error');
      setErrorMessage('Browser Speech API unavailable. Please type your shipment description in the transcript box below.');
      return;
    }

    try {
      // 1. Request microphone permission
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      await startAudioAnalyser(stream);

      // 2. Setup recognition
      const recognition = new SpeechRecognitionAPI();
      recognition.continuous = continuous;
      recognition.interimResults = true;
      recognition.lang = language;
      recognition.maxAlternatives = 1;

      finalTranscriptAccumulator.current = '';
      setTranscript('');
      setInterimTranscript('');

      recognition.onstart = () => {
        updateState('listening');
      };

      recognition.onresult = (event: any) => {
        let interim = '';
        let final = '';

        for (let i = event.resultIndex; i < event.results.length; i++) {
          const item = event.results[i];
          if (item.isFinal) {
            final += item[0].transcript + ' ';
          } else {
            interim += item[0].transcript;
          }
        }

        if (final) {
          finalTranscriptAccumulator.current += final;
          const fullText = finalTranscriptAccumulator.current.trim();
          setTranscript(fullText);
          if (onTranscriptChange) onTranscriptChange(fullText, true);
        }

        setInterimTranscript(interim);
        if (interim && onTranscriptChange) {
          onTranscriptChange(
            (finalTranscriptAccumulator.current + ' ' + interim).trim(),
            false
          );
        }
      };

      recognition.onerror = (event: any) => {
        console.error('Speech recognition error:', event.error);
        if (event.error === 'not-allowed') {
          setErrorMessage('Microphone access was denied. Please allow microphone permissions in your browser bar.');
          updateState('error');
        } else if (event.error === 'no-speech') {
          // Keep listening or allow user to speak
        } else {
          setErrorMessage(`Speech recognition error: ${event.error}`);
          updateState('error');
        }
      };

      recognition.onend = () => {
        stopAudioAnalyser();
        if (state === 'listening' || state === 'transcribing') {
          updateState('processing');
        }
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch (err: any) {
      console.error('Microphone error:', err);
      updateState('error');
      setErrorMessage(
        err.name === 'NotAllowedError'
          ? 'Microphone permission denied. Please allow microphone access or use manual input.'
          : 'Could not access microphone: ' + (err.message || 'Unknown error')
      );
    }
  };

  // Stop Recording
  const stopListening = () => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch (e) {}
      recognitionRef.current = null;
    }

    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }

    stopAudioAnalyser();
    updateState('processing');
  };

  // Reset State
  const resetListening = () => {
    stopListening();
    setTranscript('');
    setInterimTranscript('');
    finalTranscriptAccumulator.current = '';
    setErrorMessage(null);
    updateState('idle');
  };

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch (e) {}
      }
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      }
      stopAudioAnalyser();
    };
  }, []);

  return {
    isSupported,
    state,
    setState: updateState,
    transcript: (transcript + (interimTranscript ? ' ' + interimTranscript : '')).trim(),
    finalTranscript: transcript,
    interimTranscript,
    audioLevel,
    errorMessage,
    startListening,
    stopListening,
    resetListening,
    setTranscript: (text: string) => {
      finalTranscriptAccumulator.current = text;
      setTranscript(text);
      setInterimTranscript('');
    }
  };
}
