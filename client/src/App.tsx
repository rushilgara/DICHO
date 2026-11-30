import React, { useState, useEffect, useCallback } from 'react';
import { Sidebar, NavTab } from './components/Sidebar';
import { Header } from './components/Header';
import { HomePage } from './pages/HomePage';
import { RecordsPage } from './pages/RecordsPage';
import { DiscrepanciesPage } from './pages/DiscrepanciesPage';
import { ReportsPage } from './pages/ReportsPage';
import { SettingsPage } from './pages/SettingsPage';
import { RecordDetailModal } from './components/RecordDetailModal';
import { RecordEditModal } from './components/RecordEditModal';
import { DiscrepancyReviewModal } from './components/DiscrepancyReviewModal';

import { useVoiceRecorder } from './hooks/useVoiceRecorder';

import {
  fetchRecords,
  fetchStats,
  fetchActivityLogs,
  fetchSettings,
  updateSettings,
  fetchDiscrepancies,
  fetchVoiceEngineStatus,
  extractShipment,
  createRecord,
  updateRecord,
  deleteRecord,
  reviewDiscrepancy,
  seedSampleData,
  resetDatabase,
  fetchRecordById,
  resetConversationSession
} from './api/client';

import {
  ReceivingRecord,
  ExtractionResult,
  DashboardStats,
  ActivityLog,
  ApplicationSettings,
  DiscrepancyReview,
  VoiceEngineStatus
} from './types';

export function App() {
  // Navigation tabs: overview, new-receiving, records, discrepancies, reports, settings
  const [activeTab, setActiveTab] = useState<NavTab>('overview');
  const [searchQuery, setSearchQuery] = useState('');

  // Real Database state
  const [records, setRecords] = useState<ReceivingRecord[]>([]);
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [activities, setActivities] = useState<ActivityLog[]>([]);
  const [settings, setSettings] = useState<ApplicationSettings | null>(null);
  const [discrepancies, setDiscrepancies] = useState<Array<ReceivingRecord & { review_status?: string }>>([]);
  const [voiceEngineStatus, setVoiceEngineStatus] = useState<VoiceEngineStatus | null>(null);

  // Multi-Turn Persistent Receiving Session ID
  const createSessionId = () => `sess_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const [sessionId, setSessionId] = useState<string>(createSessionId);

  // Active Intake Session State (Starts clean and unpopulated)
  const [currentRecord, setCurrentRecord] = useState<Partial<ReceivingRecord> | null>(null);
  const [extractionResult, setExtractionResult] = useState<ExtractionResult | null>(null);
  const [transcript, setTranscript] = useState<string>('');
  const [assistantResponse, setAssistantResponse] = useState<string | null>(null);
  const [savedRecordId, setSavedRecordId] = useState<number | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isSeeding, setIsSeeding] = useState(false);

  // Modals state
  const [selectedRecordForDetail, setSelectedRecordForDetail] = useState<ReceivingRecord | null>(null);
  const [selectedRecordReviews, setSelectedRecordReviews] = useState<DiscrepancyReview[]>([]);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);

  const [recordToEdit, setRecordToEdit] = useState<Partial<ReceivingRecord> | null>(null);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);

  const [recordToReview, setRecordToReview] = useState<ReceivingRecord | null>(null);
  const [isReviewModalOpen, setIsReviewModalOpen] = useState(false);

  // Active language: 'auto' | 'te-IN' | 'hi-IN' | 'en-IN' (Auto-detect enabled by default)
  const [language, setLanguage] = useState<'auto' | 'te-IN' | 'hi-IN' | 'en-IN'>('auto');

  // Hardware microphone recorder with Sarvam AI Saaras v4 & Bulbul v4 Flash TTS
  const {
    state: voiceState,
    audioLevel,
    recordingDuration,
    errorMessage: voiceError,
    isSpeaking,
    startRecording,
    stopRecording,
    cancelRecording,
    playAssistantSpeech
  } = useVoiceRecorder({
    language,
    onTranscriptReady: async (spokenTranscript, detectedLang) => {
      setTranscript(spokenTranscript);
      const effectiveLang = detectedLang || language;
      if (detectedLang && language === 'auto') {
        setLanguage(detectedLang as any);
      }
      await handleProcessTranscript(spokenTranscript, effectiveLang);
    },
    onError: (err) => {
      console.warn('Voice recording notification:', err);
    }
  });

  // Process transcript through deterministic multi-turn extraction & context retention engine
  const handleProcessTranscript = useCallback(
    async (textToProcess: string, overrideLang?: string) => {
      const clean = textToProcess.trim();
      if (!clean) return;

      setIsProcessing(true);

      const targetLang = overrideLang || language;

      try {
        const res = await extractShipment(clean, targetLang, sessionId);
        setExtractionResult(res);

        const responseLang = (res as any).detected_language || targetLang;

        // If backend processed a spoken SAVE instruction ("ఇప్పుడు save చేయి")
        if (res.action === 'saved' && (res as any).record) {
          const savedRec = (res as any).record;
          setSavedRecordId(savedRec.id);
          setCurrentRecord(savedRec);
          setSessionId(createSessionId());
          if (res.assistant_response) {
            setAssistantResponse(res.assistant_response);
            await playAssistantSpeech(res.assistant_response, responseLang);
          }
          await loadInitialData();
          return;
        }

        // Updated draft or confirmed discrepancy report for active intake
        setSavedRecordId(null);
        if (res.success && res.data) {
          setCurrentRecord(res.data);
          if (res.assistant_response) {
            setAssistantResponse(res.assistant_response);
            await playAssistantSpeech(res.assistant_response, responseLang);
          }
        }
      } catch (err: any) {
        console.error('Shipment extraction error:', err);
      } finally {
        setIsProcessing(false);
      }
    },
    [language, sessionId, playAssistantSpeech]
  );

  // Load database state from SQLite
  const loadInitialData = useCallback(async () => {
    try {
      const [recordsRes, statsRes, actRes, setRes, discRes, voiceRes] = await Promise.all([
        fetchRecords({ limit: 100 }),
        fetchStats(),
        fetchActivityLogs(10),
        fetchSettings(),
        fetchDiscrepancies().catch(() => null),
        fetchVoiceEngineStatus().catch(() => null)
      ]);

      setRecords(recordsRes.records);
      setStats(statsRes);
      setActivities(actRes);
      setSettings(setRes);
      setVoiceEngineStatus(voiceRes);

      if (discRes) {
        setDiscrepancies(discRes);
      } else {
        const disc = recordsRes.records.filter(
          (r) => r.status === 'Discrepancy' || r.missing_quantity > 0 || r.damaged_quantity > 0
        );
        setDiscrepancies(disc);
      }
    } catch (err) {
      console.error('Error loading application data from SQLite:', err);
    }
  }, []);

  useEffect(() => {
    loadInitialData();
  }, [loadInitialData]);

  // Reset Session (clears unconfirmed session draft & resets multi-turn backend session)
  const handleResetSession = () => {
    cancelRecording();
    const oldSid = sessionId;
    const newSid = `sess_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    setSessionId(newSid);
    resetConversationSession(oldSid);

    setTranscript('');
    setCurrentRecord(null);
    setExtractionResult(null);
    setSavedRecordId(null);
    setAssistantResponse(null);
  };

  // Confirm and Save active session record
  const handleConfirmAndSave = async () => {
    if (!currentRecord || !currentRecord.product_name) {
      alert('Please speak or describe your shipment before confirming.');
      return;
    }

    setIsSaving(true);
    try {
      const saved = await createRecord({
        ...currentRecord,
        notes: currentRecord.notes || transcript,
        session_id: sessionId
      } as any);

      setSavedRecordId(saved.id);
      setCurrentRecord(saved);
      setSessionId(createSessionId());

      const confirmMsg =
        (saved as any).confirmation_message ||
        `Receiving record ${saved.record_number} confirmed and saved successfully.`;

      setAssistantResponse(confirmMsg);
      await playAssistantSpeech(confirmMsg, language);

      await loadInitialData();
    } catch (err: any) {
      alert(`Save error: ${err.message}`);
    } finally {
      setIsSaving(false);
    }
  };

  // Open Record Details modal
  const handleOpenRecordDetail = async (record: ReceivingRecord) => {
    setSelectedRecordForDetail(record);
    try {
      const details = await fetchRecordById(record.id);
      setSelectedRecordReviews(details.reviews || []);
    } catch {
      setSelectedRecordReviews([]);
    }
    setIsDetailModalOpen(true);
  };

  // Edit Record
  const handleOpenEditRecord = (recordToModify?: Partial<ReceivingRecord>) => {
    setRecordToEdit(recordToModify || currentRecord);
    setIsEditModalOpen(true);
  };

  const handleSaveEditedRecord = async (updated: Partial<ReceivingRecord>) => {
    setIsSaving(true);
    try {
      if (updated.id) {
        await updateRecord(updated.id, updated);
      } else {
        setCurrentRecord(updated);
      }
      setIsEditModalOpen(false);
      await loadInitialData();
    } catch (err: any) {
      alert(`Update error: ${err.message}`);
    } finally {
      setIsSaving(false);
    }
  };

  // Delete Record
  const handleDeleteRecord = async (id: number) => {
    try {
      await deleteRecord(id);
      if (savedRecordId === id) {
        setSavedRecordId(null);
        setCurrentRecord(null);
      }
      await loadInitialData();
    } catch (err: any) {
      alert(`Delete error: ${err.message}`);
    }
  };

  // Discrepancy Review
  const handleOpenReviewModal = (record: ReceivingRecord) => {
    setRecordToReview(record);
    setIsReviewModalOpen(true);
  };

  const handleSubmitReview = async (reviewData: {
    review_status: string;
    review_notes: string;
    reviewer_name: string;
  }) => {
    if (!recordToReview) return;
    try {
      await reviewDiscrepancy(recordToReview.id, reviewData);
      setIsReviewModalOpen(false);
      if (isDetailModalOpen && selectedRecordForDetail?.id === recordToReview.id) {
        await handleOpenRecordDetail(recordToReview);
      }
      await loadInitialData();
    } catch (err: any) {
      alert(`Review error: ${err.message}`);
    }
  };

  // Sample Data Seeding / Reset
  const handleSeedData = async () => {
    setIsSeeding(true);
    try {
      await seedSampleData();
      await loadInitialData();
    } catch (err: any) {
      alert(`Seed error: ${err.message}`);
    } finally {
      setIsSeeding(false);
    }
  };

  const handleResetData = async () => {
    if (!window.confirm('Reset database to clean slate? All receiving records and logs will be removed.')) return;
    try {
      await resetDatabase();
      handleResetSession();
      await loadInitialData();
    } catch (err: any) {
      alert(`Reset error: ${err.message}`);
    }
  };

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-[#F6F7F9]">
      {/* Left Glassmorphic Floating Sidebar */}
      <Sidebar
        activeTab={activeTab}
        onTabChange={(tab) => {
          setActiveTab(tab);
        }}
        discrepancyCount={discrepancies.length}
        userName={settings?.user_display_name || 'Ravi Kumar'}
        userRole={settings?.user_role || 'Warehouse Staff'}
        voiceEngineStatus={voiceEngineStatus}
      />

      {/* Main Workspace */}
      <main className="flex-1 flex flex-col h-screen overflow-hidden">
        {/* Top Header Bar */}
        <Header
          searchQuery={searchQuery}
          onSearchChange={(q) => {
            setSearchQuery(q);
            if (activeTab !== 'records' && q.trim()) setActiveTab('records');
          }}
          onSeedData={handleSeedData}
          onResetData={handleResetData}
          isSeeding={isSeeding}
        />

        {/* Scrollable Workspace Body */}
        <div className="flex-1 overflow-y-auto px-6 pb-8">
          {activeTab === 'overview' && (
            <HomePage
              voiceState={voiceState}
              transcript={transcript}
              audioLevel={audioLevel}
              recordingDuration={recordingDuration}
              language={language}
              assistantResponse={assistantResponse}
              voiceEngineStatus={voiceEngineStatus}
              onLanguageChange={(l) => setLanguage(l as any)}
              onStartRecording={startRecording}
              onStopRecording={stopRecording}
              onCancelRecording={cancelRecording}
              onResetSession={handleResetSession}
              onTranscriptChange={setTranscript}
              onProcessTranscript={handleProcessTranscript}
              isProcessing={isProcessing}
              errorMessage={voiceError}
              onPlaySpeech={(txt) => playAssistantSpeech(txt, language)}
              isSpeaking={isSpeaking}
              currentRecord={currentRecord}
              extractionResult={extractionResult}
              onConfirmAndSave={handleConfirmAndSave}
              onEditRecord={() => handleOpenEditRecord(currentRecord || undefined)}
              onViewRecordDetail={() => {
                if (savedRecordId) {
                  const r = records.find((rec) => rec.id === savedRecordId);
                  if (r) handleOpenRecordDetail(r);
                }
              }}
              onExportExcel={() => window.open('/api/reports/export/excel', '_blank')}
              isSaving={isSaving}
              savedRecordId={savedRecordId}
              activities={activities}
              onViewAllActivities={() => setActiveTab('reports')}
              onSelectRecord={(id) => {
                const r = records.find((rec) => rec.id === id);
                if (r) handleOpenRecordDetail(r);
              }}
            />
          )}

          {activeTab === 'records' && (
            <RecordsPage
              records={records}
              onSelectRecord={handleOpenRecordDetail}
              onEditRecord={handleOpenEditRecord}
              onDeleteRecord={handleDeleteRecord}
              onNewReceiving={() => setActiveTab('overview')}
              onExportExcel={() => window.open('/api/reports/export/excel', '_blank')}
              onExportCsv={() => window.open('/api/reports/export/csv', '_blank')}
            />
          )}

          {activeTab === 'discrepancies' && (
            <DiscrepanciesPage
              discrepancies={discrepancies}
              onOpenReviewModal={handleOpenReviewModal}
              onViewRecordDetail={handleOpenRecordDetail}
            />
          )}

          {activeTab === 'reports' && (
            <ReportsPage
              records={records}
              settings={settings}
              stats={stats}
              onExportExcel={() => window.open('/api/reports/export/excel', '_blank')}
              onExportCsv={() => window.open('/api/reports/export/csv', '_blank')}
              onSelectRecord={handleOpenRecordDetail}
            />
          )}

          {activeTab === 'settings' && (
            <SettingsPage
              settings={settings}
              voiceEngineStatus={voiceEngineStatus}
              onUpdateSettings={async (updated) => {
                try {
                  await updateSettings(updated);
                  await loadInitialData();
                } catch (err: any) {
                  alert(`Settings update failed: ${err.message}`);
                  await loadInitialData();
                }
              }}
              onSeedData={handleSeedData}
              onResetData={handleResetData}
            />
          )}
        </div>
      </main>

      {/* Modals */}
      <RecordDetailModal
        record={selectedRecordForDetail}
        reviews={selectedRecordReviews}
        settings={settings}
        isOpen={isDetailModalOpen}
        onClose={() => setIsDetailModalOpen(false)}
        onExportExcel={() => window.open('/api/reports/export/excel', '_blank')}
        onOpenReviewModal={() => {
          if (selectedRecordForDetail) {
            handleOpenReviewModal(selectedRecordForDetail);
          }
        }}
      />

      <RecordEditModal
        record={recordToEdit}
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        onSave={handleSaveEditedRecord}
        isSaving={isSaving}
      />

      <DiscrepancyReviewModal
        record={recordToReview}
        isOpen={isReviewModalOpen}
        onClose={() => setIsReviewModalOpen(false)}
        onSubmitReview={handleSubmitReview}
      />
    </div>
  );
}

export default App;
