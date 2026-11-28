import React from 'react';
import { VoiceHeroCard } from '../components/VoiceHeroCard';
import { LivePreviewCard } from '../components/LivePreviewCard';
import { RecentActivityCard } from '../components/RecentActivityCard';
import { VoiceState } from '../hooks/useVoiceRecorder';
import { ReceivingRecord, ExtractionResult, ActivityLog } from '../types';

interface HomePageProps {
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
  isProcessing: boolean;
  errorMessage: string | null;
  onPlaySpeech: (text: string) => void;
  isSpeaking: boolean;

  // Live Preview Props
  currentRecord: Partial<ReceivingRecord> | null;
  extractionResult: ExtractionResult | null;
  onConfirmAndSave: () => void;
  onEditRecord: () => void;
  onViewRecordDetail: () => void;
  onExportExcel: () => void;
  isSaving: boolean;
  savedRecordId: number | null;

  // Activity Props
  activities: ActivityLog[];
  onViewAllActivities: () => void;
  onSelectRecord: (id: number) => void;
}

export const HomePage: React.FC<HomePageProps> = ({
  voiceState,
  transcript,
  audioLevel,
  recordingDuration,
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
  isProcessing,
  errorMessage,
  onPlaySpeech,
  isSpeaking,

  currentRecord,
  extractionResult,
  onConfirmAndSave,
  onEditRecord,
  onViewRecordDetail,
  onExportExcel,
  isSaving,
  savedRecordId,

  activities,
  onViewAllActivities,
  onSelectRecord
}) => {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left Column: Voice Intake Center */}
      <div className="lg:col-span-7 xl:col-span-8 space-y-6">
        <VoiceHeroCard
          voiceState={voiceState}
          transcript={transcript}
          audioLevel={audioLevel}
          recordingDuration={recordingDuration}
          language={language}
          assistantResponse={assistantResponse}
          voiceEngineStatus={voiceEngineStatus}
          onLanguageChange={onLanguageChange}
          onStartRecording={onStartRecording}
          onStopRecording={onStopRecording}
          onCancelRecording={onCancelRecording}
          onResetSession={onResetSession}
          onTranscriptChange={onTranscriptChange}
          onProcessTranscript={onProcessTranscript}
          isProcessing={isProcessing}
          errorMessage={errorMessage}
          onPlaySpeech={onPlaySpeech}
          isSpeaking={isSpeaking}
        />
      </div>

      {/* Right Column: Live Document Preview + Recent Activity */}
      <div className="lg:col-span-5 xl:col-span-4 space-y-6">
        <LivePreviewCard
          currentRecord={currentRecord}
          extractionResult={extractionResult}
          onConfirmAndSave={onConfirmAndSave}
          onEditRecord={onEditRecord}
          onViewRecordDetail={onViewRecordDetail}
          onExportExcel={onExportExcel}
          isSaving={isSaving}
          savedRecordId={savedRecordId}
        />

        <RecentActivityCard
          activities={activities}
          onViewAll={onViewAllActivities}
          onSelectRecord={onSelectRecord}
        />
      </div>
    </div>
  );
};
