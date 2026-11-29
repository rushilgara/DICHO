import React, { useState } from 'react';
import {
  Mic,
  Square,
  X,
  Globe,
  Zap,
  CheckCircle2,
  FileSpreadsheet,
  Volume2,
  VolumeX,
  AlertCircle,
  Play,
  RotateCcw,
  Sparkles,
  Radio,
  Clock
} from 'lucide-react';
import { VoiceState } from '../hooks/useVoiceRecorder';

interface VoiceHeroCardProps {
  voiceState: VoiceState;
  transcript: string;
  audioLevel: number;
  recordingDuration?: number;
  language: string;
  assistantResponse?: string | null;
  voiceEngineStatus?: {
    configured: boolean;
    provider: string;
  } | null;
  onLanguageChange: (lang: string) => void;
  onStartRecording: () => void;
  onStopRecording: () => void;
  onCancelRecording?: () => void;
  onResetSession: () => void;
  onTranscriptChange: (text: string) => void;
  onProcessTranscript: (text: string) => void;
  isProcessing?: boolean;
  errorMessage?: string | null;
  onPlaySpeech?: (text: string) => void;
  isSpeaking?: boolean;
}

export const VoiceHeroCard: React.FC<VoiceHeroCardProps> = ({
  voiceState,
  transcript,
  audioLevel,
  recordingDuration = 0,
  language,
  assistantResponse,
  voiceEngineStatus,
  onLanguageChange,
  onStartRecording,
  onStopRecording,
  onCancelRecording,
  onResetSession,
  onTranscriptChange,
  onProcessTranscript,
  isProcessing = false,
  errorMessage = null,
  onPlaySpeech,
  isSpeaking = false
}) => {
  const [showLanguageDropdown, setShowLanguageDropdown] = useState(false);
  const [showManualInput, setShowManualInput] = useState(false);

  const isRecording = voiceState === 'recording';
  const isBusy = voiceState === 'transcribing' || voiceState === 'extracting' || voiceState === 'responding' || isProcessing;
  const isSpeakingNow = voiceState === 'speaking' || isSpeaking;
  const isAwaiting = voiceState === 'awaiting_user';

  const languages = [
    { code: 'auto', label: 'Auto Detect', native: 'Auto Detect' },
    { code: 'te-IN', label: 'Telugu', native: 'తెలుగు' },
    { code: 'hi-IN', label: 'Hindi', native: 'हिन्दी' },
    { code: 'en-IN', label: 'English', native: 'English (India)' }
  ];

  const currentLangObj = languages.find((l) => l.code === language) || languages[0];

  // Format recording timer: 00:05
  const formatTimer = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  // Preset realistic multilingual warehouse intake scenarios matching prompt requirements
  const demoPhrases = [
    {
      title: 'Telugu: Waffle T-Shirts (Short)',
      lang: 'te-IN',
      text: 'ఈ కన్సైన్మెంట్లో 600 వాఫిల్ టీ షర్ట్స్ రావాలి. కానీ 500 మాత్రమే వచ్చాయి. 100 మిస్సింగ్ ఉన్నాయి.'
    },
    {
      title: 'Hindi: T-Shirts (Short)',
      lang: 'hi-IN',
      text: 'आज 600 टी-शर्ट आने थे, लेकिन 500 ही मिले। 100 पीस कम हैं।'
    },
    {
      title: 'English: Basmati Rice (Damaged)',
      lang: 'en-IN',
      text: 'Received 250 bags of Basmati rice. Five bags are damaged.'
    },
    {
      title: 'Clarification: Incomplete Shipment',
      lang: 'en-IN',
      text: '500 cartons received.'
    }
  ];

  // Dynamic Waveform heights (32 bars) driven by real microphone audioLevel
  const barCount = 32;
  const waveformBars = Array.from({ length: barCount }, (_, i) => {
    if (!isRecording) {
      const centerDist = Math.abs(i - barCount / 2) / (barCount / 2);
      return Math.max(3, Math.sin(i * 0.4) * 8 + (1 - centerDist) * 8);
    }
    const variance = Math.sin(i * 1.2 + Date.now() * 0.01) * 0.5 + 0.5;
    const height = Math.max(4, audioLevel * 38 * variance + Math.random() * 8);
    return Math.min(42, height);
  });

  return (
    <div className="flex-1 flex flex-col justify-start">
      {/* Title & Tagline matching design reference */}
      <div className="mb-6">
        <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-gray-900 leading-tight">
          Speak. Document. Done.
        </h1>
        <p className="text-sm sm:text-base text-gray-500 font-medium mt-1">
          Your voice-first warehouse receiving assistant
        </p>
      </div>

      {/* Main Voice Interaction Card */}
      <div className="bg-white rounded-3xl border border-gray-200/70 shadow-card p-6 sm:p-8 relative overflow-hidden transition-all duration-300">
        {/* Subtle Warehouse graphic in bottom right */}
        <div className="absolute right-0 bottom-0 w-1/2 h-44 opacity-[0.06] pointer-events-none select-none overflow-hidden flex items-end justify-end">
          <svg viewBox="0 0 400 200" className="w-full h-full object-contain" fill="currentColor">
            <rect x="50" y="80" width="80" height="120" />
            <rect x="150" y="40" width="80" height="160" />
            <rect x="250" y="60" width="80" height="140" />
            <path d="M10 180 L390 180 M20 180 L20 120 L80 120 L80 180 M120 180 L120 100 L180 100 L180 180" stroke="currentColor" strokeWidth="4" fill="none" />
          </svg>
        </div>

        {/* Concentric ripples and Central Mic */}
        <div className="relative flex flex-col items-center justify-center my-3 py-2">
          {/* Concentric expanding ripples when actively recording */}
          <div className="relative flex items-center justify-center">
            {isRecording && (
              <>
                <div className="absolute w-44 h-44 rounded-full border border-gray-900/15 animate-ripple pointer-events-none" />
                <div className="absolute w-56 h-56 rounded-full border border-gray-900/10 animate-ripple-delayed pointer-events-none" />
              </>
            )}

            {/* Static outer ring matching screenshot */}
            <div className="w-32 h-32 rounded-full border border-gray-100 flex items-center justify-center shadow-inner">
              <div className="w-24 h-24 rounded-full bg-gray-50 border border-gray-200/80 flex items-center justify-center shadow-sm">
                {/* Main Action Button */}
                <button
                  type="button"
                  onClick={isRecording ? onStopRecording : onStartRecording}
                  disabled={isBusy}
                  className={`w-16 h-16 rounded-full text-white flex items-center justify-center shadow-lg transition-transform duration-200 active:scale-95 ${
                    isRecording
                      ? 'bg-red-600 ring-4 ring-red-500/20 scale-105'
                      : isSpeakingNow
                      ? 'bg-emerald-600 ring-4 ring-emerald-500/20 hover:scale-105 animate-pulse'
                      : isAwaiting
                      ? 'bg-gray-950 hover:bg-black ring-4 ring-emerald-500/30 scale-105'
                      : 'bg-gray-950 hover:bg-black hover:scale-105'
                  }`}
                  aria-label={isRecording ? 'Stop recording' : isAwaiting ? 'Answer follow-up' : 'Start voice intake'}
                >
                  {isRecording ? (
                    <Square className="w-6 h-6 text-white fill-white animate-pulse" />
                  ) : isSpeakingNow ? (
                    <Volume2 className="w-7 h-7 text-white animate-pulse" />
                  ) : (
                    <Mic className="w-7 h-7 text-white" />
                  )}
                </button>
              </div>
            </div>
          </div>

          {/* Action text & recording timer */}
          <div className="text-center mt-4">
            {isRecording ? (
              <div className="flex items-center justify-center space-x-2 text-red-600">
                <span className="w-2.5 h-2.5 rounded-full bg-red-600 animate-ping" />
                <span className="text-base font-bold">Recording Speech...</span>
                <span className="px-2 py-0.5 rounded-md bg-red-50 text-xs font-mono font-bold">
                  {formatTimer(recordingDuration)}
                </span>
                {onCancelRecording && (
                  <button
                    onClick={onCancelRecording}
                    title="Cancel recording"
                    className="p-1 rounded-full hover:bg-gray-100 text-gray-400 hover:text-gray-700 ml-1"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
            ) : isSpeakingNow ? (
              <div className="flex items-center justify-center space-x-2 text-emerald-700">
                <Volume2 className="w-4 h-4 animate-bounce text-emerald-600" />
                <span className="text-base font-bold">DICHO Speaking...</span>
                <span className="text-xs text-emerald-600">(Tap mic to answer or interrupt)</span>
              </div>
            ) : isBusy ? (
              <div className="text-gray-800">
                <h3 className="text-base font-bold flex items-center justify-center space-x-2">
                  <span className="w-2 h-2 rounded-full bg-gray-900 animate-pulse" />
                  <span>
                    {voiceState === 'transcribing'
                      ? 'Transcribing speech with Saaras v4...'
                      : voiceState === 'extracting'
                      ? 'Extracting shipment details & context...'
                      : 'Processing voice intake...'}
                  </span>
                </h3>
              </div>
            ) : isAwaiting ? (
              <div>
                <h3 className="text-base font-bold text-gray-900 flex items-center justify-center space-x-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping mr-1" />
                  <span>Tap to reply / answer follow-up</span>
                </h3>
                <p className="text-xs text-gray-500 max-w-sm mt-1">
                  Press the microphone to answer DICHO or continue the conversation
                </p>
              </div>
            ) : (
              <div>
                <h3 className="text-base font-bold text-gray-900">Tap to speak</h3>
                <p className="text-xs text-gray-500 max-w-sm mt-1">
                  Describe your shipment, issue or update in your natural language
                </p>
              </div>
            )}
          </div>

          {/* Real Audio Waveform Visualization */}
          <div className="flex items-center justify-center space-x-1 h-12 my-3">
            {waveformBars.map((height, idx) => (
              <span
                key={idx}
                style={{ height: `${height}px` }}
                className={`w-1 rounded-full transition-all duration-75 ${
                  isRecording
                    ? audioLevel > 0.08
                      ? 'bg-gray-950'
                      : 'bg-gray-400'
                    : 'bg-gray-200'
                }`}
              />
            ))}
          </div>

          {/* Language Selector Pill */}
          <div className="relative mt-1">
            <button
              type="button"
              onClick={() => setShowLanguageDropdown(!showLanguageDropdown)}
              className="flex items-center space-x-2 px-4 py-2 rounded-full bg-gray-100 hover:bg-gray-200/80 border border-gray-200/80 text-xs font-semibold text-gray-800 transition-colors shadow-xs"
            >
              <Globe className="w-3.5 h-3.5 text-gray-600" />
              <span>{currentLangObj.label}</span>
              <span className="text-gray-400 text-[10px]">({currentLangObj.native})</span>
              <span className="text-gray-500 text-[10px]">⌵</span>
            </button>

            {/* Dropdown Menu */}
            {showLanguageDropdown && (
              <div className="absolute left-1/2 -translate-x-1/2 mt-2 w-48 bg-white rounded-2xl shadow-xl border border-gray-200 py-1.5 z-30 animate-fadeIn">
                <div className="px-3 py-1 text-[10px] font-bold text-gray-400 uppercase tracking-wider">
                  Select Language
                </div>
                {languages.map((l) => (
                  <button
                    key={l.code}
                    onClick={() => {
                      onLanguageChange(l.code);
                      setShowLanguageDropdown(false);
                    }}
                    className={`w-full flex items-center justify-between px-3.5 py-2 text-xs font-medium text-left transition-colors ${
                      language === l.code ? 'bg-gray-100 text-gray-900 font-bold' : 'text-gray-600 hover:bg-gray-50'
                    }`}
                  >
                    <span>{l.label}</span>
                    <span className="text-gray-400 text-[11px]">{l.native}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Natural Conversational Assistant Speech Response Card */}
        {assistantResponse && (
          <div className="mt-4 p-4 rounded-2xl bg-gray-50 border border-gray-200/90 text-xs text-gray-800 animate-fadeIn">
            <div className="flex items-center justify-between pb-2 mb-2 border-b border-gray-200/60">
              <div className="flex items-center space-x-1.5 font-bold text-gray-900">
                <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                <span>DICHO Assistant Response</span>
              </div>
              {onPlaySpeech && (
                <button
                  onClick={() => onPlaySpeech(assistantResponse)}
                  className="px-2.5 py-1 rounded-full bg-white border border-gray-200 text-[11px] font-semibold text-gray-700 hover:bg-gray-100 flex items-center space-x-1 shadow-xs transition-colors"
                >
                  {isSpeaking ? <VolumeX className="w-3 h-3 text-red-500" /> : <Volume2 className="w-3 h-3 text-emerald-600" />}
                  <span>{isSpeaking ? 'Playing Voice...' : 'Replay Voice'}</span>
                </button>
              )}
            </div>
            <p className="text-sm font-medium text-gray-800 leading-relaxed font-sans">
              "{assistantResponse}"
            </p>
          </div>
        )}

        {/* Live / Interim Transcript Box */}
        {(transcript || isRecording || showManualInput) && (
          <div className="mt-4 pt-4 border-t border-gray-100 animate-fadeIn">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-gray-700 flex items-center space-x-1.5">
                <span>Recognized Speech Transcript</span>
                {isRecording && <span className="w-2 h-2 rounded-full bg-red-500 animate-ping" />}
              </span>
              <div className="flex items-center space-x-2">
                {transcript && onPlaySpeech && (
                  <button
                    onClick={() => onPlaySpeech(transcript)}
                    title="Speak transcript"
                    className="p-1 rounded-md hover:bg-gray-100 text-gray-600"
                  >
                    {isSpeaking ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                  </button>
                )}
                {transcript && (
                  <button
                    onClick={onResetSession}
                    title="Clear session"
                    className="p-1 rounded-md hover:bg-gray-100 text-gray-400 hover:text-gray-600"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
            <textarea
              value={transcript}
              onChange={(e) => onTranscriptChange(e.target.value)}
              placeholder="Live transcription will appear here. You can also edit or type directly..."
              rows={2}
              className="w-full p-3 text-xs sm:text-sm bg-gray-50 border border-gray-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-gray-900 transition-all resize-none text-gray-800"
            />
            {transcript && !isRecording && (
              <div className="flex justify-end mt-2">
                <button
                  onClick={() => onProcessTranscript(transcript)}
                  disabled={isBusy}
                  className="px-4 py-1.5 rounded-full bg-gray-900 text-white text-xs font-medium hover:bg-black transition-colors flex items-center space-x-1.5 shadow-xs"
                >
                  <Sparkles className="w-3 h-3" />
                  <span>{isProcessing ? 'Processing...' : 'Structure & Extract'}</span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* Error message banner */}
        {errorMessage && (
          <div className="mt-4 p-3 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-800 flex items-start space-x-2">
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <div className="flex-1">
              <p className="font-semibold">{errorMessage}</p>
              <button
                type="button"
                onClick={() => setShowManualInput(true)}
                className="text-amber-900 underline font-medium mt-1 inline-block"
              >
                Open manual transcript editor
              </button>
            </div>
          </div>
        )}

        {/* Interactive Quick-Test Demo Chips */}
        <div className="mt-5 pt-4 border-t border-gray-100">
          <div className="text-[11px] font-semibold text-gray-400 uppercase tracking-wider mb-2 flex items-center justify-between">
            <span>Evaluator Demonstration Scenarios</span>
            <span className="text-[10px] text-gray-400 font-normal">Click to test without mic</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {demoPhrases.map((phrase, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => {
                  onLanguageChange(phrase.lang);
                  onTranscriptChange(phrase.text);
                  onProcessTranscript(phrase.text);
                }}
                className="text-left p-2.5 rounded-xl bg-gray-50 hover:bg-gray-100 border border-gray-200/70 text-xs transition-all group"
              >
                <div className="flex items-center space-x-1.5 text-gray-900 font-semibold mb-0.5">
                  <Play className="w-3 h-3 text-gray-500 group-hover:text-black transition-colors" />
                  <span className="truncate">{phrase.title}</span>
                </div>
                <p className="text-[10px] text-gray-500 line-clamp-2 leading-relaxed font-sans">
                  "{phrase.text}"
                </p>
              </button>
            ))}
          </div>
        </div>

        {/* Feature Pills matching design reference */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-6 pt-5 border-t border-gray-100">
          <div className="flex items-center space-x-2 text-xs text-gray-700 font-medium">
            <div className="w-6 h-6 rounded-full bg-gray-100 flex items-center justify-center shrink-0">
              <Zap className="w-3.5 h-3.5 text-gray-800" />
            </div>
            <div>
              <span className="font-bold block leading-tight">Multilingual</span>
              <span className="text-[10px] text-gray-400">(Telugu, Hindi, English)</span>
            </div>
          </div>

          <div className="flex items-center space-x-2 text-xs text-gray-700 font-medium">
            <div className="w-6 h-6 rounded-full bg-gray-100 flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-3.5 h-3.5 text-gray-800" />
            </div>
            <div>
              <span className="font-bold block leading-tight">Auto-Fill</span>
              <span className="text-[10px] text-gray-400">Forms & Reports</span>
            </div>
          </div>

          <div className="flex items-center space-x-2 text-xs text-gray-700 font-medium">
            <div className="w-6 h-6 rounded-full bg-gray-100 flex items-center justify-center shrink-0">
              <FileSpreadsheet className="w-3.5 h-3.5 text-gray-800" />
            </div>
            <div>
              <span className="font-bold block leading-tight">Export</span>
              <span className="text-[10px] text-gray-400">Excel & PDF</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
