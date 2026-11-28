import React from 'react';
import {
  X,
  Printer,
  Download,
  AlertTriangle,
  CheckCircle,
  Clock,
  Building,
  Calendar,
  FileText
} from 'lucide-react';
import { ReceivingRecord, DiscrepancyReview, ApplicationSettings } from '../types';

interface RecordDetailModalProps {
  record: ReceivingRecord | null;
  reviews?: DiscrepancyReview[];
  settings?: ApplicationSettings | null;
  isOpen: boolean;
  onClose: () => void;
  onExportExcel?: () => void;
  onOpenReviewModal?: () => void;
}

export const RecordDetailModal: React.FC<RecordDetailModalProps> = ({
  record,
  reviews = [],
  settings,
  isOpen,
  onClose,
  onExportExcel,
  onOpenReviewModal
}) => {
  if (!isOpen || !record) return null;

  const handlePrint = () => {
    window.print();
  };

  const isDiscrepancy =
    record.status === 'Discrepancy' ||
    record.missing_quantity > 0 ||
    record.damaged_quantity > 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm overflow-y-auto animate-fadeIn">
      <div className="bg-white rounded-3xl max-w-2xl w-full p-6 sm:p-8 shadow-2xl border border-gray-200 relative my-8 print:m-0 print:p-0 print:border-none print:shadow-none">
        {/* Header Bar */}
        <div className="flex items-center justify-between pb-5 border-b border-gray-200 print:hidden">
          <div className="flex items-center space-x-2">
            <span className="w-2 h-2 rounded-full bg-gray-900" />
            <h2 className="text-lg font-bold text-gray-900">Goods Received Note (GRN)</h2>
          </div>
          <div className="flex items-center space-x-2">
            <button
              onClick={handlePrint}
              title="Print Goods Received Note"
              className="p-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 transition-colors"
            >
              <Printer className="w-4 h-4" />
            </button>
            <button
              onClick={onClose}
              className="p-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Printable GRN Document Layout */}
        <div className="py-6 space-y-6 text-gray-800">
          {/* Document Top Branding */}
          <div className="flex items-start justify-between">
            <div>
              <div className="flex items-center space-x-2">
                <span className="text-xl font-black tracking-tight">DICHO.</span>
                <span className="text-xs px-2 py-0.5 rounded-md bg-gray-100 font-semibold text-gray-600">
                  OFFICIAL RECEIVING RECORD
                </span>
              </div>
              <p className="text-xs text-gray-500 mt-1">
                {settings?.warehouse_name || 'Bhiwandi Central Hub, WH-04'}
              </p>
            </div>
            <div className="text-right">
              <span className="text-xs font-mono font-bold text-gray-900 block">
                {record.record_number}
              </span>
              <span className="text-xs text-gray-500">
                Date: {record.receiving_date}
              </span>
            </div>
          </div>

          {/* Consignment & Supplier Details Box */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 p-4 rounded-2xl bg-gray-50 border border-gray-200/70 text-xs">
            <div>
              <span className="text-gray-400 block font-medium">Consignment ID</span>
              <span className="font-bold text-gray-900 font-mono text-sm">
                {record.consignment_id || 'N/A'}
              </span>
            </div>
            <div>
              <span className="text-gray-400 block font-medium">Supplier / Vendor</span>
              <span className="font-semibold text-gray-900">
                {record.supplier_name || 'Direct Delivery'}
              </span>
            </div>
            <div>
              <span className="text-gray-400 block font-medium">Product / SKU</span>
              <span className="font-semibold text-gray-900">
                {record.product_name}
              </span>
            </div>
            <div>
              <span className="text-gray-400 block font-medium">Receiving Status</span>
              <span
                className={`inline-block mt-0.5 px-2 py-0.5 rounded-full text-[11px] font-bold ${
                  record.status === 'Complete'
                    ? 'bg-emerald-100 text-emerald-800'
                    : record.status === 'Discrepancy'
                    ? 'bg-red-100 text-red-800'
                    : 'bg-amber-100 text-amber-800'
                }`}
              >
                {record.status}
              </span>
            </div>
          </div>

          {/* Quantity Reconciliation Table */}
          <div>
            <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">
              Quantity Reconciliation
            </h4>
            <div className="border border-gray-200 rounded-2xl overflow-hidden">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-gray-100 text-gray-700 font-semibold border-b border-gray-200">
                    <th className="py-2.5 px-4">Expected Qty</th>
                    <th className="py-2.5 px-4">Physically Received</th>
                    <th className="py-2.5 px-4">Missing Qty</th>
                    <th className="py-2.5 px-4">Damaged Qty</th>
                    <th className="py-2.5 px-4">Discrepancy Classification</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  <tr className="font-medium text-gray-900">
                    <td className="py-3 px-4 font-bold">{record.expected_quantity}</td>
                    <td className="py-3 px-4 text-emerald-700 font-bold">{record.received_quantity}</td>
                    <td className="py-3 px-4 text-red-600 font-bold">{record.missing_quantity}</td>
                    <td className="py-3 px-4 text-amber-600 font-bold">{record.damaged_quantity}</td>
                    <td className="py-3 px-4 capitalize font-semibold">
                      {record.discrepancy_type.replace(/_/g, ' ')}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* Discrepancy Alert / Warning */}
          {isDiscrepancy && (
            <div className="p-3.5 rounded-2xl bg-red-50 border border-red-200 text-xs flex items-start space-x-2.5">
              <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <div>
                <span className="font-bold text-red-900 block">Discrepancy Flagged</span>
                <p className="text-red-700 mt-0.5">
                  {record.missing_quantity > 0
                    ? `Physical count was short by ${record.missing_quantity} units against invoice.`
                    : ''}
                  {record.damaged_quantity > 0
                    ? ` ${record.damaged_quantity} units identified as defective/damaged during unloading.`
                    : ''}
                </p>
              </div>
            </div>
          )}

          {/* Notes and Original Transcript */}
          {record.transcript && (
            <div className="p-3.5 rounded-2xl bg-gray-50 border border-gray-200/80 text-xs">
              <span className="font-bold text-gray-600 block mb-1">
                Audio Intake Transcript ({record.audio_language})
              </span>
              <p className="italic text-gray-700 font-serif">"{record.transcript}"</p>
            </div>
          )}

          {/* Supervisor Reviews History */}
          {reviews.length > 0 && (
            <div>
              <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">
                Supervisor Audit & Reviews
              </h4>
              <div className="space-y-2">
                {reviews.map((rev) => (
                  <div
                    key={rev.id}
                    className="p-3 rounded-xl bg-gray-50 border border-gray-200 text-xs flex items-start justify-between"
                  >
                    <div>
                      <span className="font-bold text-gray-900">{rev.reviewer_name || 'Supervisor'}</span>
                      <span className="ml-2 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-gray-200">
                        {rev.review_status}
                      </span>
                      <p className="text-gray-600 mt-1">{rev.review_notes || 'Reviewed and confirmed.'}</p>
                    </div>
                    <span className="text-[10px] text-gray-400">
                      {rev.reviewed_at ? rev.reviewed_at.split('T')[0] : ''}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Formal Signatures Section */}
          <div className="pt-6 border-t border-gray-200 grid grid-cols-2 sm:grid-cols-3 gap-6 text-xs text-gray-500">
            <div>
              <div className="h-10 border-b border-gray-300 mb-1"></div>
              <span className="font-semibold block text-gray-800">Unloading Staff</span>
              <span className="text-[10px] text-gray-400">Physical Count Verified</span>
            </div>
            <div>
              <div className="h-10 border-b border-gray-300 mb-1"></div>
              <span className="font-semibold block text-gray-800">Warehouse Supervisor</span>
              <span className="text-[10px] text-gray-400">Discrepancy Sign-Off</span>
            </div>
            <div className="hidden sm:block">
              <div className="h-10 border-b border-gray-300 mb-1"></div>
              <span className="font-semibold block text-gray-800">Carrier / Driver</span>
              <span className="text-[10px] text-gray-400">Acknowledgment</span>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="pt-4 border-t border-gray-200 flex items-center justify-between print:hidden">
          {isDiscrepancy && onOpenReviewModal && (
            <button
              onClick={onOpenReviewModal}
              className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold shadow-xs transition-colors"
            >
              Sign-Off Discrepancy
            </button>
          )}
          <div className="flex items-center space-x-2 ml-auto">
            <button
              onClick={onExportExcel}
              className="px-4 py-2 rounded-xl bg-gray-900 hover:bg-black text-white text-xs font-semibold shadow-xs flex items-center space-x-1.5 transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export Excel</span>
            </button>
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-semibold transition-colors"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
