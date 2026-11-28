import React from 'react';
import {
  Package,
  CheckCircle2,
  AlertCircle,
  Download,
  Copy,
  ArrowRight,
  Edit2,
  Check,
  Sparkles
} from 'lucide-react';
import { ReceivingRecord, ExtractionResult } from '../types';

interface LivePreviewCardProps {
  currentRecord: Partial<ReceivingRecord> | null;
  extractionResult: ExtractionResult | null;
  onConfirmAndSave: () => void;
  onEditRecord: () => void;
  onViewRecordDetail?: () => void;
  onExportExcel?: () => void;
  isSaving?: boolean;
  savedRecordId?: number | null;
}

export const LivePreviewCard: React.FC<LivePreviewCardProps> = ({
  currentRecord,
  extractionResult,
  onConfirmAndSave,
  onEditRecord,
  onViewRecordDetail,
  onExportExcel,
  isSaving = false,
  savedRecordId = null
}) => {
  const [copied, setCopied] = React.useState(false);

  // If no record has been created/extracted yet, show genuine clean empty state
  if (!currentRecord) {
    return (
      <div className="bg-white rounded-3xl border border-gray-200/80 shadow-card p-8 text-center flex flex-col items-center justify-center min-h-[360px] relative overflow-hidden transition-all">
        <div className="w-14 h-14 rounded-2xl bg-gray-50 border border-gray-200/70 flex items-center justify-center text-gray-400 mb-4 shadow-inner">
          <Package className="w-7 h-7 text-gray-400" />
        </div>
        <h3 className="text-base font-bold text-gray-900 tracking-tight">
          Your workspace is ready.
        </h3>
        <p className="text-xs text-gray-500 max-w-xs mt-1.5 leading-relaxed">
          Speak to create your first receiving record, or tap a quick-test scenario to generate structured documents.
        </p>
        <div className="mt-5 px-3.5 py-1.5 rounded-full bg-gray-50 border border-gray-200/60 text-[11px] text-gray-500 font-medium flex items-center space-x-2">
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
          <span>Awaiting voice intake session...</span>
        </div>
      </div>
    );
  }

  const isDiscrepancy =
    currentRecord.status === 'Discrepancy' ||
    (currentRecord.missing_quantity ?? 0) > 0 ||
    (currentRecord.damaged_quantity ?? 0) > 0;

  const handleCopy = () => {
    const summary = `DICHO Receiving Report\nConsignment ID: ${currentRecord.consignment_id || 'N/A'}\nProduct: ${currentRecord.product_name}\nExpected: ${currentRecord.expected_quantity}\nReceived: ${currentRecord.received_quantity}\nMissing: ${currentRecord.missing_quantity}\nStatus: ${currentRecord.status}`;
    navigator.clipboard.writeText(summary);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="space-y-4 animate-fadeIn">
      {/* Top Banner */}
      {savedRecordId ? (
        <div className="bg-emerald-50/90 border border-emerald-200/90 rounded-2xl p-4 flex items-center justify-between shadow-xs transition-all">
          <div className="flex items-center space-x-3">
            <div className="w-8 h-8 rounded-full bg-emerald-500 text-white flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <div>
              <h4 className="text-xs font-bold text-gray-900 leading-tight">
                Record saved successfully!
              </h4>
              <p className="text-[11px] text-gray-500">
                Persisted in SQLite database and ready for export.
              </p>
            </div>
          </div>
          {onViewRecordDetail && (
            <button
              onClick={onViewRecordDetail}
              className="px-3 py-1.5 rounded-full bg-white border border-gray-200 text-xs font-semibold text-gray-800 hover:bg-gray-50 flex items-center space-x-1 shadow-xs transition-colors shrink-0"
            >
              <span>View Record</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      ) : (
        <div className="bg-white border border-gray-200/80 rounded-2xl p-4 flex items-center justify-between shadow-xs">
          <div className="flex items-center space-x-3">
            <div className="w-8 h-8 rounded-full bg-amber-500/10 text-amber-600 flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4 text-amber-600" />
            </div>
            <div>
              <h4 className="text-xs font-bold text-gray-900 leading-tight">
                Review Structured Intake
              </h4>
              <p className="text-[11px] text-gray-500">
                Verify extracted values before confirming record.
              </p>
            </div>
          </div>
          <button
            onClick={onConfirmAndSave}
            disabled={isSaving}
            className="px-3.5 py-1.5 rounded-full bg-gray-950 text-white hover:bg-black text-xs font-semibold flex items-center space-x-1 shadow-xs transition-colors shrink-0"
          >
            <span>{isSaving ? 'Saving...' : 'Confirm & Save'}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Main Live Preview Document Card */}
      <div className="bg-white rounded-3xl border border-gray-200/80 shadow-card p-6 relative">
        <div className="flex items-center justify-between pb-4 border-b border-gray-100">
          <div className="flex items-center space-x-2.5">
            <div className="w-8 h-8 rounded-xl bg-gray-100 flex items-center justify-center text-gray-800">
              <Package className="w-4 h-4" />
            </div>
            <h3 className="text-sm font-bold text-gray-900 tracking-tight">
              Receiving Report
            </h3>
          </div>
          {/* Status Badge */}
          <span
            className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
              savedRecordId
                ? currentRecord.status === 'Complete'
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-red-50 text-red-700 border-red-200'
                : 'bg-amber-50 text-amber-700 border-amber-200'
            }`}
          >
            {savedRecordId ? currentRecord.status : 'Draft Review'}
          </span>
        </div>

        {/* Key-Value Details Grid */}
        <div className="py-4 space-y-2.5 text-xs">
          <div className="flex items-center justify-between py-1">
            <span className="text-gray-500 font-medium">Consignment ID</span>
            <span className="font-semibold text-gray-900 font-mono">
              {currentRecord.consignment_id || 'N/A'}
            </span>
          </div>

          <div className="flex items-center justify-between py-1">
            <span className="text-gray-500 font-medium">Product</span>
            <span className="font-semibold text-gray-900 text-right max-w-[180px] truncate">
              {currentRecord.product_name || 'Warehouse Shipment'}
            </span>
          </div>

          {currentRecord.supplier_name && (
            <div className="flex items-center justify-between py-1">
              <span className="text-gray-500 font-medium">Supplier</span>
              <span className="font-semibold text-gray-900 text-right max-w-[180px] truncate">
                {currentRecord.supplier_name}
              </span>
            </div>
          )}

          <div className="flex items-center justify-between py-1">
            <span className="text-gray-500 font-medium">Expected Quantity</span>
            <span className="font-semibold text-gray-900">
              {currentRecord.expected_quantity ?? 0}
            </span>
          </div>

          <div className="flex items-center justify-between py-1">
            <span className="text-gray-500 font-medium">Received Quantity</span>
            <span className="font-semibold text-gray-900">
              {currentRecord.received_quantity ?? 0}
            </span>
          </div>

          <div className="flex items-center justify-between py-1">
            <span className="text-gray-500 font-medium">Missing Quantity</span>
            <span
              className={`font-semibold ${
                (currentRecord.missing_quantity ?? 0) > 0 ? 'text-red-600 font-bold' : 'text-gray-900'
              }`}
            >
              {currentRecord.missing_quantity ?? 0}
            </span>
          </div>

          {(currentRecord.damaged_quantity ?? 0) > 0 && (
            <div className="flex items-center justify-between py-1">
              <span className="text-gray-500 font-medium">Damaged Quantity</span>
              <span className="font-semibold text-amber-600 font-bold">
                {currentRecord.damaged_quantity}
              </span>
            </div>
          )}

          <div className="flex items-center justify-between py-1 pt-2 border-t border-gray-100">
            <span className="text-gray-500 font-medium">Status</span>
            <span
              className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                currentRecord.status === 'Discrepancy'
                  ? 'bg-red-100 text-red-700'
                  : currentRecord.status === 'Complete'
                  ? 'bg-emerald-100 text-emerald-700'
                  : 'bg-amber-100 text-amber-700'
              }`}
            >
              {currentRecord.status || 'Pending Review'}
            </span>
          </div>
        </div>

        {/* Discrepancy Alert Banner */}
        {isDiscrepancy && (
          <div className="my-2 p-3 rounded-2xl bg-red-50 border border-red-200/80 flex items-start space-x-2.5">
            <div className="w-4 h-4 rounded-full bg-red-500 text-white flex items-center justify-center shrink-0 mt-0.5">
              <span className="text-[10px] font-bold">!</span>
            </div>
            <p className="text-[11px] font-medium text-red-800 leading-relaxed">
              {(currentRecord.missing_quantity ?? 0) > 0
                ? `Short shipment detected (${currentRecord.missing_quantity} missing). Please verify with supplier.`
                : (currentRecord.damaged_quantity ?? 0) > 0
                ? `Damaged goods detected (${currentRecord.damaged_quantity} damaged). File carrier claim.`
                : 'Shipment discrepancy detected. Verification required.'}
            </p>
          </div>
        )}

        {/* Action Controls */}
        <div className="flex items-center space-x-2 pt-3 border-t border-gray-100">
          <button
            onClick={onExportExcel || (() => window.open('/api/reports/export/excel', '_blank'))}
            className="flex-1 py-2.5 px-4 rounded-2xl bg-gray-950 hover:bg-black text-white text-xs font-semibold flex items-center justify-center space-x-2 shadow-sm transition-all"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export to Excel ⌵</span>
          </button>

          <button
            onClick={handleCopy}
            title="Copy Report Details"
            className="w-10 h-10 rounded-2xl bg-gray-100 hover:bg-gray-200 flex items-center justify-center text-gray-700 transition-colors"
          >
            {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
          </button>

          <button
            onClick={onEditRecord}
            title="Edit Quantities or Details"
            className="w-10 h-10 rounded-2xl bg-gray-100 hover:bg-gray-200 flex items-center justify-center text-gray-700 transition-colors"
          >
            <Edit2 className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
