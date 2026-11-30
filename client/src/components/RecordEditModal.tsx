import React, { useState, useEffect } from 'react';
import { X, Save, AlertCircle } from 'lucide-react';
import { ReceivingRecord } from '../types';

interface RecordEditModalProps {
  record: Partial<ReceivingRecord> | null;
  isOpen: boolean;
  onClose: () => void;
  onSave: (updated: Partial<ReceivingRecord>) => void;
  isSaving?: boolean;
}

export const RecordEditModal: React.FC<RecordEditModalProps> = ({
  record,
  isOpen,
  onClose,
  onSave,
  isSaving = false
}) => {
  const [formData, setFormData] = useState({
    product_name: record?.product_name || '',
    supplier_name: record?.supplier_name || '',
    consignment_id: record?.consignment_id || '',
    expected_quantity: record?.expected_quantity ?? 0,
    received_quantity: record?.received_quantity ?? 0,
    damaged_quantity: record?.damaged_quantity ?? 0,
    receiving_date: record?.receiving_date || new Date().toISOString().split('T')[0],
    notes: record?.notes || '',
    status: record?.status || 'Pending Review'
  });

  const [computedMissing, setComputedMissing] = useState<number>(0);
  const [computedDiscrepancy, setComputedDiscrepancy] = useState<string>('none');
  const [error, setError] = useState<string | null>(null);

  // Sync form state whenever target record or modal open state changes
  useEffect(() => {
    if (record) {
      setFormData({
        product_name: record.product_name || '',
        supplier_name: record.supplier_name || '',
        consignment_id: record.consignment_id || '',
        expected_quantity: record.expected_quantity ?? 0,
        received_quantity: record.received_quantity ?? 0,
        damaged_quantity: record.damaged_quantity ?? 0,
        receiving_date: record.receiving_date || new Date().toISOString().split('T')[0],
        notes: record.notes || '',
        status: record.status || 'Pending Review'
      });
      setError(null);
    }
  }, [record, isOpen]);

  // Recalculate on any quantity change
  useEffect(() => {
    const exp = Math.max(0, Number(formData.expected_quantity) || 0);
    const rec = Math.max(0, Number(formData.received_quantity) || 0);
    const dam = Math.max(0, Number(formData.damaged_quantity) || 0);

    let mis = 0;
    let disc = 'none';
    let stat = 'Complete';

    if (exp >= rec + dam) {
      mis = exp - rec - dam;
    } else {
      mis = 0;
    }

    if (mis > 0 && dam > 0) {
      disc = 'short_and_damaged';
      stat = 'Discrepancy';
    } else if (mis > 0) {
      disc = 'short_shipment';
      stat = 'Discrepancy';
    } else if (dam > 0) {
      disc = 'damaged_goods';
      stat = 'Discrepancy';
    } else if (rec > exp) {
      disc = 'excess_shipment';
      stat = 'Discrepancy';
    }

    setComputedMissing(mis);
    setComputedDiscrepancy(disc);
    setFormData((prev) => ({ ...prev, status: stat as any }));
  }, [formData.expected_quantity, formData.received_quantity, formData.damaged_quantity]);

  if (!isOpen || !record) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!formData.product_name.trim()) {
      setError('Product name is required.');
      return;
    }

    onSave({
      ...record,
      ...formData,
      expected_quantity: Number(formData.expected_quantity),
      received_quantity: Number(formData.received_quantity),
      damaged_quantity: Number(formData.damaged_quantity),
      missing_quantity: computedMissing,
      discrepancy_type: computedDiscrepancy as any
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm overflow-y-auto">
      <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-gray-200 relative my-8">
        <div className="flex items-center justify-between pb-4 border-b border-gray-100">
          <h3 className="text-base font-bold text-gray-900">
            {record.id ? 'Edit Receiving Record' : 'Review & Verify Extracted Fields'}
          </h3>
          <button
            onClick={onClose}
            className="p-1.5 rounded-xl hover:bg-gray-100 text-gray-400 hover:text-gray-700"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {error && (
          <div className="my-3 p-3 rounded-xl bg-red-50 text-red-700 text-xs flex items-center space-x-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="py-4 space-y-4 text-xs">
          <div>
            <label className="font-semibold text-gray-700 block mb-1">Product Name *</label>
            <input
              type="text"
              required
              value={formData.product_name}
              onChange={(e) => setFormData({ ...formData, product_name: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-gray-900 text-gray-900 font-medium"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="font-semibold text-gray-700 block mb-1">Consignment ID</label>
              <input
                type="text"
                value={formData.consignment_id}
                onChange={(e) => setFormData({ ...formData, consignment_id: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-gray-900 text-gray-900 font-mono"
              />
            </div>
            <div>
              <label className="font-semibold text-gray-700 block mb-1">Supplier / Vendor</label>
              <input
                type="text"
                value={formData.supplier_name}
                onChange={(e) => setFormData({ ...formData, supplier_name: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-gray-900 text-gray-900"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3 p-3 rounded-2xl bg-gray-50 border border-gray-100">
            <div>
              <label className="font-semibold text-gray-600 block mb-1">Expected Qty</label>
              <input
                type="number"
                min="0"
                value={formData.expected_quantity}
                onChange={(e) => setFormData({ ...formData, expected_quantity: Number(e.target.value) })}
                className="w-full px-3 py-1.5 rounded-lg border border-gray-200 focus:ring-1 focus:ring-gray-900 text-gray-900 font-bold"
              />
            </div>
            <div>
              <label className="font-semibold text-gray-600 block mb-1">Received Qty</label>
              <input
                type="number"
                min="0"
                value={formData.received_quantity}
                onChange={(e) => setFormData({ ...formData, received_quantity: Number(e.target.value) })}
                className="w-full px-3 py-1.5 rounded-lg border border-gray-200 focus:ring-1 focus:ring-gray-900 text-emerald-700 font-bold"
              />
            </div>
            <div>
              <label className="font-semibold text-gray-600 block mb-1">Damaged Qty</label>
              <input
                type="number"
                min="0"
                value={formData.damaged_quantity}
                onChange={(e) => setFormData({ ...formData, damaged_quantity: Number(e.target.value) })}
                className="w-full px-3 py-1.5 rounded-lg border border-gray-200 focus:ring-1 focus:ring-gray-900 text-amber-700 font-bold"
              />
            </div>
          </div>

          {/* Automatic Calculation Results */}
          <div className="p-3 rounded-xl bg-gray-100/70 text-xs flex items-center justify-between">
            <div>
              <span className="text-gray-500 block">Calculated Missing Quantity</span>
              <span className={`font-bold ${computedMissing > 0 ? 'text-red-600' : 'text-gray-800'}`}>
                {computedMissing} units
              </span>
            </div>
            <div className="text-right">
              <span className="text-gray-500 block">Status Classification</span>
              <span
                className={`font-bold capitalize ${
                  computedDiscrepancy !== 'none' ? 'text-red-600' : 'text-emerald-600'
                }`}
              >
                {computedDiscrepancy.replace(/_/g, ' ')}
              </span>
            </div>
          </div>

          <div>
            <label className="font-semibold text-gray-700 block mb-1">Receiving Date</label>
            <input
              type="date"
              value={formData.receiving_date}
              onChange={(e) => setFormData({ ...formData, receiving_date: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-gray-900 text-gray-900"
            />
          </div>

          <div>
            <label className="font-semibold text-gray-700 block mb-1">Remarks / Warehouse Notes</label>
            <textarea
              rows={2}
              value={formData.notes}
              onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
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
              disabled={isSaving}
              className="px-5 py-2 rounded-xl bg-gray-950 hover:bg-black text-white font-semibold flex items-center space-x-1.5 shadow-sm"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{isSaving ? 'Saving...' : 'Apply Changes'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
