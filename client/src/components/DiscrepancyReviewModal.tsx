import React, { useState } from 'react';
import { X, CheckCircle, AlertTriangle } from 'lucide-react';
import { ReceivingRecord } from '../types';

interface DiscrepancyReviewModalProps {
  record: ReceivingRecord | null;
  isOpen: boolean;
  onClose: () => void;
  onSubmitReview: (reviewData: {
    review_status: string;
    review_notes: string;
    reviewer_name: string;
  }) => void;
  isSubmitting?: boolean;
}

export const DiscrepancyReviewModal: React.FC<DiscrepancyReviewModalProps> = ({
  record,
  isOpen,
  onClose,
  onSubmitReview,
  isSubmitting = false
}) => {
  const [reviewStatus, setReviewStatus] = useState<'Resolved' | 'Reviewed' | 'Escalated'>('Resolved');
  const [reviewNotes, setReviewNotes] = useState('Supplier contacted. Credit note issued for missing units.');
  const [reviewerName, setReviewerName] = useState('Ravi Kumar (Supervisor)');

  if (!isOpen || !record) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmitReview({
      review_status: reviewStatus,
      review_notes: reviewNotes,
      reviewer_name: reviewerName
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm overflow-y-auto">
      <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-gray-200 relative my-8">
        <div className="flex items-center justify-between pb-4 border-b border-gray-100">
          <div className="flex items-center space-x-2">
            <AlertTriangle className="w-5 h-5 text-red-500" />
            <h3 className="text-base font-bold text-gray-900">
              Supervisor Discrepancy Sign-Off
            </h3>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-xl hover:bg-gray-100 text-gray-400 hover:text-gray-700"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="py-4 space-y-4 text-xs">
          {/* Target Record Summary */}
          <div className="p-3 rounded-2xl bg-gray-50 border border-gray-200/80 space-y-1">
            <div className="flex justify-between font-bold text-gray-900">
              <span>{record.product_name}</span>
              <span className="font-mono">{record.consignment_id}</span>
            </div>
            <div className="flex justify-between text-gray-500">
              <span>Expected: {record.expected_quantity} | Recv: {record.received_quantity}</span>
              <span className="text-red-600 font-bold">
                {record.missing_quantity > 0 ? `${record.missing_quantity} Short` : ''}
                {record.damaged_quantity > 0 ? ` ${record.damaged_quantity} Damaged` : ''}
              </span>
            </div>
          </div>

          <div>
            <label className="font-semibold text-gray-700 block mb-1">Review Resolution Status</label>
            <select
              value={reviewStatus}
              onChange={(e) => setReviewStatus(e.target.value as any)}
              className="w-full px-3 py-2 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-gray-900 text-gray-900 font-semibold"
            >
              <option value="Resolved">Resolved (Credit note or shortage reconciled)</option>
              <option value="Reviewed">Reviewed (Pending supplier response)</option>
              <option value="Escalated">Escalated (Dispute with logistics carrier)</option>
            </select>
          </div>

          <div>
            <label className="font-semibold text-gray-700 block mb-1">Supervisor Name</label>
            <input
              type="text"
              required
              value={reviewerName}
              onChange={(e) => setReviewerName(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-gray-900 text-gray-900"
            />
          </div>

          <div>
            <label className="font-semibold text-gray-700 block mb-1">Supervisor Audit Notes</label>
            <textarea
              rows={3}
              required
              value={reviewNotes}
              onChange={(e) => setReviewNotes(e.target.value)}
              placeholder="e.g. Verified with unloading lead. Supplier agreed to dispatch remaining units..."
              className="w-full px-3 py-2 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-gray-900 text-gray-900 resize-none"
            />
          </div>

          <div className="pt-3 border-t border-gray-100 flex items-center justify-end space-x-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2 rounded-xl bg-gray-950 hover:bg-black text-white font-semibold flex items-center space-x-1.5 shadow-sm"
            >
              <CheckCircle className="w-3.5 h-3.5 text-emerald-400" />
              <span>{isSubmitting ? 'Submitting...' : 'Sign-Off Discrepancy'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
