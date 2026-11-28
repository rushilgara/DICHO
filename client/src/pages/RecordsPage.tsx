import React, { useState } from 'react';
import {
  FileText,
  Search,
  Filter,
  Download,
  Eye,
  Edit2,
  Trash2,
  AlertTriangle,
  CheckCircle2,
  Calendar,
  ArrowUpDown,
  Plus
} from 'lucide-react';
import { ReceivingRecord } from '../types';

interface RecordsPageProps {
  records: ReceivingRecord[];
  onSelectRecord: (record: ReceivingRecord) => void;
  onEditRecord: (record: ReceivingRecord) => void;
  onDeleteRecord: (id: number) => void;
  onNewReceiving: () => void;
  onExportExcel: () => void;
  onExportCsv: () => void;
  isLoading?: boolean;
}

export const RecordsPage: React.FC<RecordsPageProps> = ({
  records,
  onSelectRecord,
  onEditRecord,
  onDeleteRecord,
  onNewReceiving,
  onExportExcel,
  onExportCsv,
  isLoading = false
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [sortField, setSortField] = useState<'created_at' | 'expected_quantity' | 'received_quantity'>('created_at');
  const [sortAsc, setSortAsc] = useState<boolean>(false);
  const [deleteConfirmId, setDeleteConfirmId] = useState<number | null>(null);

  // Filter and search
  const filteredRecords = records.filter((r) => {
    const matchesSearch =
      r.product_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      r.supplier_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      r.consignment_id.toLowerCase().includes(searchTerm.toLowerCase()) ||
      r.record_number.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesStatus =
      statusFilter === 'all' ? true : r.status.toLowerCase() === statusFilter.toLowerCase();

    return matchesSearch && matchesStatus;
  });

  // Sort
  const sortedRecords = [...filteredRecords].sort((a, b) => {
    let valA = a[sortField];
    let valB = b[sortField];
    if (typeof valA === 'string') {
      return sortAsc ? valA.localeCompare(valB as string) : (valB as string).localeCompare(valA);
    }
    return sortAsc ? Number(valA) - Number(valB) : Number(valB) - Number(valA);
  });

  return (
    <div className="space-y-6">
      {/* Page Title & Top Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-gray-900">
            Receiving Records
          </h1>
          <p className="text-xs sm:text-sm text-gray-500 font-medium mt-0.5">
            Total {records.length} receiving records stored in SQLite database
          </p>
        </div>

        <div className="flex items-center space-x-2">
          <button
            onClick={onExportCsv}
            className="px-3.5 py-2 rounded-2xl bg-white border border-gray-200 text-xs font-semibold text-gray-700 hover:bg-gray-50 shadow-xs flex items-center space-x-1.5 transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            <span>CSV</span>
          </button>
          <button
            onClick={onExportExcel}
            className="px-3.5 py-2 rounded-2xl bg-white border border-gray-200 text-xs font-semibold text-gray-700 hover:bg-gray-50 shadow-xs flex items-center space-x-1.5 transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Excel (.xlsx)</span>
          </button>
          <button
            onClick={onNewReceiving}
            className="px-4 py-2 rounded-2xl bg-gray-950 hover:bg-black text-white text-xs font-semibold shadow-xs flex items-center space-x-1.5 transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Receiving</span>
          </button>
        </div>
      </div>

      {/* Search and Filter Bar */}
      <div className="bg-white rounded-3xl border border-gray-200/80 shadow-card p-4 flex flex-col md:flex-row items-center justify-between gap-4">
        {/* Search */}
        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Filter product, supplier, consignment..."
            className="w-full pl-10 pr-4 py-2 rounded-xl bg-gray-50 border border-gray-200 text-xs focus:bg-white focus:outline-none focus:ring-2 focus:ring-gray-900 transition-all text-gray-800"
          />
        </div>

        {/* Filter Pills */}
        <div className="flex items-center space-x-1.5 w-full md:w-auto overflow-x-auto pb-1 md:pb-0">
          {['all', 'Complete', 'Discrepancy', 'Pending Review'].map((status) => (
            <button
              key={status}
              onClick={() => setStatusFilter(status)}
              className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-colors ${
                statusFilter === status
                  ? 'bg-gray-950 text-white font-semibold'
                  : 'bg-gray-100 hover:bg-gray-200 text-gray-600'
              }`}
            >
              {status === 'all' ? 'All Records' : status}
            </button>
          ))}
        </div>
      </div>

      {/* Main Records Table */}
      <div className="bg-white rounded-3xl border border-gray-200/80 shadow-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-gray-50 text-gray-600 font-semibold border-b border-gray-200/80">
                <th className="py-3.5 px-4">Record ID</th>
                <th className="py-3.5 px-4">Consignment</th>
                <th className="py-3.5 px-4">Date</th>
                <th className="py-3.5 px-4">Product</th>
                <th className="py-3.5 px-4">Supplier</th>
                <th className="py-3.5 px-4 text-right">Expected</th>
                <th className="py-3.5 px-4 text-right">Received</th>
                <th className="py-3.5 px-4 text-right">Missing</th>
                <th className="py-3.5 px-4 text-center">Status</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {isLoading ? (
                <tr>
                  <td colSpan={10} className="py-12 text-center text-gray-400">
                    Loading records from database...
                  </td>
                </tr>
              ) : sortedRecords.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-16 text-center text-gray-400">
                    <FileText className="w-10 h-10 mx-auto text-gray-300 mb-2" />
                    <p className="font-semibold text-gray-600">No receiving records found</p>
                    <p className="text-xs text-gray-400 mt-1">
                      Speak your shipment details on the Home page or click Load Sample Data.
                    </p>
                  </td>
                </tr>
              ) : (
                sortedRecords.map((r) => (
                  <tr
                    key={r.id}
                    className="hover:bg-gray-50/80 transition-colors group cursor-pointer"
                    onClick={() => onSelectRecord(r)}
                  >
                    <td className="py-3.5 px-4 font-mono font-bold text-gray-900">
                      {r.record_number}
                    </td>
                    <td className="py-3.5 px-4 font-mono font-medium text-gray-600">
                      {r.consignment_id || '—'}
                    </td>
                    <td className="py-3.5 px-4 text-gray-500 whitespace-nowrap">
                      {r.receiving_date}
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-gray-900 max-w-[200px] truncate">
                      {r.product_name}
                    </td>
                    <td className="py-3.5 px-4 text-gray-600 max-w-[160px] truncate">
                      {r.supplier_name || '—'}
                    </td>
                    <td className="py-3.5 px-4 text-right font-semibold text-gray-900">
                      {r.expected_quantity}
                    </td>
                    <td className="py-3.5 px-4 text-right font-bold text-emerald-700">
                      {r.received_quantity}
                    </td>
                    <td className="py-3.5 px-4 text-right font-bold">
                      <span className={r.missing_quantity > 0 ? 'text-red-600' : 'text-gray-400'}>
                        {r.missing_quantity}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-center">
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
                    <td
                      className="py-3.5 px-4 text-right space-x-1"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        onClick={() => onSelectRecord(r)}
                        title="View Goods Received Note"
                        className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-500 hover:text-gray-900 transition-colors"
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => onEditRecord(r)}
                        title="Edit record"
                        className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-500 hover:text-gray-900 transition-colors"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => setDeleteConfirmId(r.id)}
                        title="Delete record"
                        className="p-1.5 rounded-lg hover:bg-red-50 text-gray-400 hover:text-red-600 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Delete Confirmation Modal */}
      {deleteConfirmId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-white rounded-3xl max-w-sm w-full p-6 shadow-2xl border border-gray-200 space-y-4">
            <div className="w-10 h-10 rounded-full bg-red-100 text-red-600 flex items-center justify-center">
              <Trash2 className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-gray-900">Confirm Deletion</h3>
              <p className="text-xs text-gray-500 mt-1">
                Are you sure you want to permanently delete this receiving record from SQLite?
              </p>
            </div>
            <div className="flex items-center justify-end space-x-2 pt-2">
              <button
                onClick={() => setDeleteConfirmId(null)}
                className="px-4 py-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-xs font-semibold text-gray-700"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  onDeleteRecord(deleteConfirmId);
                  setDeleteConfirmId(null);
                }}
                className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-xs font-semibold text-white shadow-sm"
              >
                Delete Record
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
