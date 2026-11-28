export type ReceivingStatus = 'Complete' | 'Discrepancy' | 'Pending Review';

export type DiscrepancyType = 'none' | 'short_shipment' | 'excess_shipment' | 'damaged_goods' | 'short_and_damaged';

export interface ReceivingRecord {
  id: number;
  record_number: string;
  consignment_id: string;
  product_name: string;
  supplier_name: string;
  expected_quantity: number;
  received_quantity: number;
  missing_quantity: number;
  damaged_quantity: number;
  discrepancy_type: DiscrepancyType;
  receiving_date: string;
  notes: string;
  status: ReceivingStatus;
  transcript: string;
  audio_language: string;
  created_at: string;
  updated_at: string;
}

export interface DiscrepancyReview {
  id: number;
  receiving_record_id: number;
  review_status: 'Pending Review' | 'Reviewed' | 'Resolved' | 'Escalated';
  review_notes: string;
  reviewer_name: string;
  reviewed_at: string | null;
  created_at: string;
}

export interface ActivityLog {
  id: number;
  type: string;
  title: string;
  description: string;
  severity: 'success' | 'error' | 'warning' | 'info';
  record_id: number | null;
  created_at: string;
}

export interface ApplicationSettings {
  id: number;
  warehouse_name: string;
  default_language: 'en-IN' | 'hi-IN' | 'te-IN';
  user_display_name: string;
  user_role: string;
  date_format: string;
  number_format: string;
  updated_at: string;
}

export interface ExtractionResult {
  success: boolean;
  data: {
    consignment_id: string;
    product_name: string;
    supplier_name: string;
    expected_quantity: number;
    received_quantity: number;
    missing_quantity: number;
    damaged_quantity: number;
    discrepancy_type: DiscrepancyType;
    discrepancy_message?: string;
    receiving_date: string;
    notes: string;
    status: ReceivingStatus;
    transcript: string;
    audio_language: string;
  };
  clarifications: string[];
  assistant_response?: string;
}

export interface VoiceEngineStatus {
  provider: string;
  configured: boolean;
  stt_enabled: boolean;
  tts_enabled: boolean;
  stt_model: string;
  tts_model: string;
  cache_entries?: number;
  supported_languages: string[];
}

export interface DashboardStats {
  total_records: number;
  completed_records: number;
  discrepancy_records: number;
  pending_records: number;
  total_expected_quantity: number;
  total_received_quantity: number;
  total_missing_quantity: number;
  total_damaged_quantity: number;
}
