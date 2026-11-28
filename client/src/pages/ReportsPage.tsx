import React, { useState } from 'react';
import {
  FileSpreadsheet,
  FileText,
  AlertTriangle,
  Download,
  Printer,
  Calendar,
  Building,
  CheckCircle2,
  TrendingUp,
  Package
} from 'lucide-react';
import { ReceivingRecord, ApplicationSettings, DashboardStats } from '../types';

interface ReportsPageProps {
  records: ReceivingRecord[];
  settings: ApplicationSettings | null;
  stats: DashboardStats | null;
  onExportExcel: () => void;
  onExportCsv: () => void;
  onSelectRecord: (record: ReceivingRecord) => void;
}

export const ReportsPage: React.FC<ReportsPageProps> = ({
  records,
  settings,
  stats,
  onExportExcel,
  onExportCsv,
  onSelectRecord
}) => {
  const [activeReportTab, setActiveReportTab] = useState<'grn' | 'discrepancy' | 'history'>('history');

  const discrepancyRecords = records.filter(
    (r) => r.status === 'Discrepancy' || r.missing_quantity > 0 || r.damaged_quantity > 0
  );

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-gray-900">
            Reports & Documentation
          </h1>
          <p className="text-xs sm:text-sm text-gray-500 font-medium mt-0.5">
            Generate official warehouse documentation, audit reports and Excel exports
          </p>
        </div>

        {/* Global Export Buttons */}
        <div className="flex items-center space-x-2">
          <button
            onClick={onExportCsv}
            className="px-3.5 py-2 rounded-2xl bg-white border border-gray-200 text-xs font-semibold text-gray-700 hover:bg-gray-50 shadow-xs flex items-center space-x-1.5 transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
          <button
            onClick={onExportExcel}
            className="px-4 py-2 rounded-2xl bg-gray-950 hover:bg-black text-white text-xs font-semibold shadow-xs flex items-center space-x-1.5 transition-colors"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400" />
            <span>Export Master Excel (.xlsx)</span>
          </button>
        </div>
      </div>

      {/* Report Selection Cards matching Round 2 requirements */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* 1. Goods Received Note (GRN) */}
        <div
          onClick={() => setActiveReportTab('grn')}
          className={`p-5 rounded-3xl border transition-all cursor-pointer ${
            activeReportTab === 'grn'
              ? 'bg-white border-gray-900 shadow-card ring-2 ring-gray-900/10'
              : 'bg-white border-gray-200/80 shadow-xs hover:border-gray-300'
          }`}
        >
          <div className="flex items-center justify-between mb-3">
            <div className="w-10 h-10 rounded-2xl bg-gray-100 flex items-center justify-center text-gray-800">
              <FileText className="w-5 h-5" />
            </div>
            <span className="text-[11px] font-bold text-gray-400 font-mono">GRN REPORT</span>
          </div>
          <h3 className="text-sm font-bold text-gray-900">Goods Received Note (GRN)</h3>
          <p className="text-xs text-gray-500 mt-1 leading-relaxed">
            Formal receipt document for individual consignments with inspector signatures.
          </p>
        </div>

        {/* 2. Discrepancy Report */}
        <div
          onClick={() => setActiveReportTab('discrepancy')}
          className={`p-5 rounded-3xl border transition-all cursor-pointer ${
            activeReportTab === 'discrepancy'
              ? 'bg-white border-gray-900 shadow-card ring-2 ring-gray-900/10'
              : 'bg-white border-gray-200/80 shadow-xs hover:border-gray-300'
          }`}
        >
          <div className="flex items-center justify-between mb-3">
            <div className="w-10 h-10 rounded-2xl bg-red-50 flex items-center justify-center text-red-600">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <span className="text-[11px] font-bold text-red-500 font-mono">
              {discrepancyRecords.length} FLAGGED
            </span>
          </div>
          <h3 className="text-sm font-bold text-gray-900">Discrepancy Audit Report</h3>
          <p className="text-xs text-gray-500 mt-1 leading-relaxed">
            Detailed shortage, damage, and supplier dispute reconciliation ledger.
          </p>
        </div>

        {/* 3. Receiving History Report */}
        <div
          onClick={() => setActiveReportTab('history')}
          className={`p-5 rounded-3xl border transition-all cursor-pointer ${
            activeReportTab === 'history'
              ? 'bg-white border-gray-900 shadow-card ring-2 ring-gray-900/10'
              : 'bg-white border-gray-200/80 shadow-xs hover:border-gray-300'
          }`}
        >
          <div className="flex items-center justify-between mb-3">
            <div className="w-10 h-10 rounded-2xl bg-emerald-50 flex items-center justify-center text-emerald-700">
              <TrendingUp className="w-5 h-5" />
            </div>
            <span className="text-[11px] font-bold text-gray-400 font-mono">
              {records.length} TOTAL
            </span>
          </div>
          <h3 className="text-sm font-bold text-gray-900">Receiving History Ledger</h3>
          <p className="text-xs text-gray-500 mt-1 leading-relaxed">
            Chronological receiving summary with volume statistics and supplier ratings.
          </p>
        </div>
      </div>

      {/* Active Report View Container */}
      <div className="bg-white rounded-3xl border border-gray-200/80 shadow-card p-6 space-y-4">
        <div className="flex items-center justify-between pb-4 border-b border-gray-100">
          <div>
            <h3 className="text-base font-bold text-gray-900">
              {activeReportTab === 'grn'
                ? 'Goods Received Notes (Select record to view or print)'
                : activeReportTab === 'discrepancy'
                ? 'Consolidated Discrepancy Audit'
                : 'Warehouse Receiving History Ledger'}
            </h3>
            <p className="text-xs text-gray-400">
              {settings?.warehouse_name || 'Bhiwandi Central Hub, WH-04'}
            </p>
          </div>

          <button
            onClick={() => window.print()}
            className="px-3.5 py-1.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-xs font-semibold text-gray-700 flex items-center space-x-1.5 transition-colors"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print View</span>
          </button>
        </div>

        {/* Report Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-gray-50 text-gray-600 font-semibold border-b border-gray-200">
                <th className="py-3 px-4">Record #</th>
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4">Consignment</th>
                <th className="py-3 px-4">Product Name</th>
                <th className="py-3 px-4">Supplier</th>
                <th className="py-3 px-4 text-right">Expected</th>
                <th className="py-3 px-4 text-right">Received</th>
                <th className="py-3 px-4 text-right">Missing</th>
                <th className="py-3 px-4 text-center">Status</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {(activeReportTab === 'discrepancy' ? discrepancyRecords : records).map((r) => (
                <tr
                  key={r.id}
                  onClick={() => onSelectRecord(r)}
                  className="hover:bg-gray-50/80 transition-colors cursor-pointer"
                >
                  <td className="py-3 px-4 font-mono font-bold text-gray-900">
                    {r.record_number}
                  </td>
                  <td className="py-3 px-4 text-gray-500">{r.receiving_date}</td>
                  <td className="py-3 px-4 font-mono font-medium text-gray-700">
                    {r.consignment_id || '—'}
                  </td>
                  <td className="py-3 px-4 font-semibold text-gray-900 max-w-[200px] truncate">
                    {r.product_name}
                  </td>
                  <td className="py-3 px-4 text-gray-600 max-w-[160px] truncate">
                    {r.supplier_name || '—'}
                  </td>
                  <td className="py-3 px-4 text-right font-semibold text-gray-900">
                    {r.expected_quantity}
                  </td>
                  <td className="py-3 px-4 text-right font-bold text-emerald-700">
                    {r.received_quantity}
                  </td>
                  <td className="py-3 px-4 text-right font-bold">
                    <span className={r.missing_quantity > 0 ? 'text-red-600' : 'text-gray-400'}>
                      {r.missing_quantity}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-center">
                    <span
                      className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                        r.status === 'Complete'
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : r.status === 'Discrepancy'
                          ? 'bg-red-50 text-red-700 border-red-200'
                          : 'bg-amber-50 text-amber-700 border-amber-200'
                      }`}
                    >
                      {r.status}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectRecord(r);
                      }}
                      className="text-xs font-semibold text-gray-900 hover:underline"
                    >
                      View Note →
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
