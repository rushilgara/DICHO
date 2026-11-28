import React, { useState } from 'react';
import {
  AlertTriangle,
  PackageX,
  ShieldAlert,
  CheckCircle,
  Clock,
  Check,
  Search,
  Filter
} from 'lucide-react';
import { ReceivingRecord } from '../types';

interface DiscrepanciesPageProps {
  discrepancies: Array<ReceivingRecord & { review_status?: string; review_notes?: string }>;
  onOpenReviewModal: (record: ReceivingRecord) => void;
  onViewRecordDetail: (record: ReceivingRecord) => void;
  isLoading?: boolean;
}

export const DiscrepanciesPage: React.FC<DiscrepanciesPageProps> = ({
  discrepancies,
  onOpenReviewModal,
  onViewRecordDetail,
  isLoading = false
}) => {
  const [filterType, setFilterType] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<string>('all');

  // Metrics
  const totalShort = discrepancies.reduce((acc, d) => acc + (d.missing_quantity || 0), 0);
  const totalDamaged = discrepancies.reduce((acc, d) => acc + (d.damaged_quantity || 0), 0);
  const pendingCount = discrepancies.filter((d) => (d.review_status || d.status) === 'Pending Review').length;
  const resolvedCount = discrepancies.filter((d) => (d.review_status || d.status) === 'Resolved').length;

  const filtered = discrepancies.filter((d) => {
    const matchType = filterType === 'all' ? true : d.discrepancy_type === filterType;
    const currentReviewStatus = d.review_status || (d.status === 'Complete' ? 'Resolved' : 'Pending Review');
    const matchStatus = filterStatus === 'all' ? true : currentReviewStatus.toLowerCase() === filterStatus.toLowerCase();
    return matchType && matchStatus;
  });

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-gray-900">
          Discrepancy Management
        </h1>
        <p className="text-xs sm:text-sm text-gray-500 font-medium mt-0.5">
          Audit short shipments, damaged items, and carrier dispute resolution
        </p>
      </div>

      {/* Summary Stat Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-white rounded-3xl p-5 border border-gray-200/80 shadow-card">
          <div className="flex items-center space-x-2 text-gray-500 text-xs font-semibold mb-2">
            <AlertTriangle className="w-4 h-4 text-red-500" />
            <span>Discrepant Shipments</span>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-gray-900">
            {discrepancies.length}
          </div>
          <span className="text-[11px] text-gray-400 mt-1 block">Requiring audit</span>
        </div>

        <div className="bg-white rounded-3xl p-5 border border-gray-200/80 shadow-card">
          <div className="flex items-center space-x-2 text-gray-500 text-xs font-semibold mb-2">
            <PackageX className="w-4 h-4 text-red-600" />
            <span>Total Units Missing</span>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-red-600">
            {totalShort}
          </div>
          <span className="text-[11px] text-gray-400 mt-1 block">Short count items</span>
        </div>

        <div className="bg-white rounded-3xl p-5 border border-gray-200/80 shadow-card">
          <div className="flex items-center space-x-2 text-gray-500 text-xs font-semibold mb-2">
            <ShieldAlert className="w-4 h-4 text-amber-500" />
            <span>Total Units Damaged</span>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-amber-600">
            {totalDamaged}
          </div>
          <span className="text-[11px] text-gray-400 mt-1 block">Defective / broken</span>
        </div>

        <div className="bg-white rounded-3xl p-5 border border-gray-200/80 shadow-card">
          <div className="flex items-center space-x-2 text-gray-500 text-xs font-semibold mb-2">
            <Clock className="w-4 h-4 text-blue-500" />
            <span>Pending Review</span>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-gray-900">
            {pendingCount}
          </div>
          <span className="text-[11px] text-emerald-600 font-semibold mt-1 block">
            {resolvedCount} resolved
          </span>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-white rounded-3xl border border-gray-200/80 shadow-card p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center space-x-2">
          <span className="text-xs font-semibold text-gray-500">Discrepancy Type:</span>
          {['all', 'short_shipment', 'damaged_goods', 'short_and_damaged', 'excess_shipment'].map((type) => (
            <button
              key={type}
              onClick={() => setFilterType(type)}
              className={`px-3 py-1.5 rounded-full text-xs font-medium capitalize transition-colors ${
                filterType === type
                  ? 'bg-gray-950 text-white font-semibold'
                  : 'bg-gray-100 hover:bg-gray-200 text-gray-600'
              }`}
            >
              {type === 'all' ? 'All Types' : type.replace(/_/g, ' ')}
            </button>
          ))}
        </div>

        <div className="flex items-center space-x-2">
          <span className="text-xs font-semibold text-gray-500">Status:</span>
          {['all', 'Pending Review', 'Resolved'].map((st) => (
            <button
              key={st}
              onClick={() => setFilterStatus(st)}
              className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${
                filterStatus === st
                  ? 'bg-gray-950 text-white font-semibold'
                  : 'bg-gray-100 hover:bg-gray-200 text-gray-600'
              }`}
            >
              {st === 'all' ? 'All' : st}
            </button>
          ))}
        </div>
      </div>

      {/* Discrepancies Table */}
      <div className="bg-white rounded-3xl border border-gray-200/80 shadow-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-gray-50 text-gray-600 font-semibold border-b border-gray-200/80">
                <th className="py-3.5 px-4">Consignment</th>
                <th className="py-3.5 px-4">Product</th>
                <th className="py-3.5 px-4">Supplier</th>
                <th className="py-3.5 px-4 text-center">Expected / Received</th>
                <th className="py-3.5 px-4 text-center">Missing</th>
                <th className="py-3.5 px-4 text-center">Damaged</th>
                <th className="py-3.5 px-4 text-center">Classification</th>
                <th className="py-3.5 px-4 text-center">Review Status</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {isLoading ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-gray-400">
                    Loading discrepancies...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-16 text-center text-gray-400">
                    <CheckCircle className="w-10 h-10 mx-auto text-emerald-500 mb-2" />
                    <p className="font-semibold text-gray-800">No discrepancies found</p>
                    <p className="text-xs text-gray-400 mt-1">
                      All received shipments match expected invoice quantities.
                    </p>
                  </td>
                </tr>
              ) : (
                filtered.map((d) => {
                  const currentStatus = d.review_status || (d.status === 'Complete' ? 'Resolved' : 'Pending Review');
                  const isResolved = currentStatus === 'Resolved';

                  return (
                    <tr
                      key={d.id}
                      onClick={() => onViewRecordDetail(d)}
                      className="hover:bg-gray-50/80 transition-colors cursor-pointer"
                    >
                      <td className="py-3.5 px-4 font-mono font-bold text-gray-900">
                        {d.consignment_id || d.record_number}
                      </td>
                      <td className="py-3.5 px-4 font-semibold text-gray-900 max-w-[200px] truncate">
                        {d.product_name}
                      </td>
                      <td className="py-3.5 px-4 text-gray-600 max-w-[160px] truncate">
                        {d.supplier_name || 'Direct'}
                      </td>
                      <td className="py-3.5 px-4 text-center font-semibold text-gray-800">
                        {d.expected_quantity} / <span className="text-emerald-700">{d.received_quantity}</span>
                      </td>
                      <td className="py-3.5 px-4 text-center font-bold text-red-600">
                        {d.missing_quantity > 0 ? d.missing_quantity : '—'}
                      </td>
                      <td className="py-3.5 px-4 text-center font-bold text-amber-600">
                        {d.damaged_quantity > 0 ? d.damaged_quantity : '—'}
                      </td>
                      <td className="py-3.5 px-4 text-center capitalize font-medium text-gray-700">
                        {d.discrepancy_type.replace(/_/g, ' ')}
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                            isResolved
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-amber-50 text-amber-700 border-amber-200'
                          }`}
                        >
                          {currentStatus}
                        </span>
                      </td>
                      <td
                        className="py-3.5 px-4 text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          onClick={() => onOpenReviewModal(d)}
                          className="px-3 py-1.5 rounded-xl bg-gray-900 hover:bg-black text-white text-xs font-semibold shadow-xs transition-colors"
                        >
                          {isResolved ? 'Update Review' : 'Sign-Off'}
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
