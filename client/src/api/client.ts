import {
  ReceivingRecord,
  ExtractionResult,
  DashboardStats,
  ActivityLog,
  ApplicationSettings,
  DiscrepancyReview,
  VoiceEngineStatus
} from '../types';

const API_BASE = '/api';

export async function fetchVoiceEngineStatus(): Promise<VoiceEngineStatus> {
  const res = await fetch(`${API_BASE}/voice/status`);
  if (!res.ok) throw new Error('Failed to fetch voice engine status');
  return res.json();
}

export async function fetchStats(): Promise<DashboardStats> {
  const res = await fetch(`${API_BASE}/stats`);
  if (!res.ok) throw new Error('Failed to fetch statistics');
  return res.json();
}

export async function extractShipment(
  transcript: string,
  audioLanguage: string = 'en-IN',
  sessionId?: string
): Promise<ExtractionResult & { action?: string; record?: ReceivingRecord; session_id?: string; session_status?: string }> {
  const res = await fetch(`${API_BASE}/extract`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ transcript, audio_language: audioLanguage, session_id: sessionId })
  });
  if (!res.ok) throw new Error('Failed to extract shipment details');
  return res.json();
}

export async function resetConversationSession(sessionId?: string): Promise<void> {
  if (!sessionId) return;
  await fetch(`${API_BASE}/conversation/reset`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ session_id: sessionId })
  }).catch(() => {});
}

export async function fetchRecords(params: {
  search?: string;
  status?: string;
  discrepancy_type?: string;
  date_from?: string;
  date_to?: string;
  sort?: string;
  order?: string;
  page?: number;
  limit?: number;
} = {}): Promise<{ records: ReceivingRecord[]; pagination: { total: number; page: number; limit: number; pages: number } }> {
  const query = new URLSearchParams();
  Object.entries(params).forEach(([key, val]) => {
    if (val !== undefined && val !== '') query.append(key, String(val));
  });

  const res = await fetch(`${API_BASE}/records?${query.toString()}`);
  if (!res.ok) throw new Error('Failed to fetch records');
  return res.json();
}

export async function fetchRecordById(id: number | string): Promise<{
  record: ReceivingRecord;
  reviews: DiscrepancyReview[];
  settings: ApplicationSettings;
}> {
  const res = await fetch(`${API_BASE}/records/${id}`);
  if (!res.ok) throw new Error('Failed to fetch record details');
  return res.json();
}

export async function createRecord(data: Partial<ReceivingRecord>): Promise<ReceivingRecord> {
  const res = await fetch(`${API_BASE}/records`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.errors?.join(', ') || errorData.error || 'Failed to create record');
  }
  return res.json();
}

export async function updateRecord(id: number | string, data: Partial<ReceivingRecord>): Promise<ReceivingRecord> {
  const res = await fetch(`${API_BASE}/records/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.errors?.join(', ') || errorData.error || 'Failed to update record');
  }
  return res.json();
}

export async function deleteRecord(id: number | string): Promise<{ message: string }> {
  const res = await fetch(`${API_BASE}/records/${id}`, { method: 'DELETE' });
  if (!res.ok) throw new Error('Failed to delete record');
  return res.json();
}

export async function fetchDiscrepancies(): Promise<Array<ReceivingRecord & { review_status?: string; review_notes?: string }>> {
  const res = await fetch(`${API_BASE}/discrepancies`);
  if (!res.ok) throw new Error('Failed to fetch discrepancies');
  return res.json();
}

export async function reviewDiscrepancy(id: number | string, reviewData: {
  review_status: string;
  review_notes: string;
  reviewer_name?: string;
}): Promise<{ message: string }> {
  const res = await fetch(`${API_BASE}/discrepancies/${id}/review`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(reviewData)
  });
  if (!res.ok) throw new Error('Failed to save discrepancy review');
  return res.json();
}

export async function fetchActivityLogs(limit: number = 10): Promise<ActivityLog[]> {
  const res = await fetch(`${API_BASE}/activity?limit=${limit}`);
  if (!res.ok) throw new Error('Failed to fetch activity logs');
  return res.json();
}

export async function fetchSettings(): Promise<ApplicationSettings> {
  const res = await fetch(`${API_BASE}/settings`);
  if (!res.ok) throw new Error('Failed to fetch settings');
  return res.json();
}

export async function updateSettings(data: Partial<ApplicationSettings>): Promise<ApplicationSettings> {
  const res = await fetch(`${API_BASE}/settings`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  });
  if (!res.ok) throw new Error('Failed to update settings');
  return res.json();
}

export async function seedSampleData(): Promise<{ message: string; count: number }> {
  const res = await fetch(`${API_BASE}/seed`, { method: 'POST' });
  if (!res.ok) throw new Error('Failed to seed sample data');
  return res.json();
}

export async function resetDatabase(): Promise<{ message: string }> {
  const res = await fetch(`${API_BASE}/reset`, { method: 'POST' });
  if (!res.ok) throw new Error('Failed to reset database');
  return res.json();
}
