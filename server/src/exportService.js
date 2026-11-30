import * as XLSX from 'xlsx';

/**
 * DICHO Report and Export Service
 * Generates local XLSX and CSV files with ₹0 cost.
 */

// Generate Excel XLSX Workbook buffer
export function generateExcelReport(records, options = {}) {
  const { title = 'DICHO Warehouse Receiving Report', warehouse = 'Bhiwandi Central Hub, WH-04' } = options;

  // Transform records into clean rows
  const rows = records.map((r, idx) => ({
    'S.No': idx + 1,
    'Record Number': r.record_number,
    'Consignment ID': r.consignment_id || 'N/A',
    'Receiving Date': r.receiving_date,
    'Product Name': r.product_name,
    'Supplier / Vendor': r.supplier_name || 'N/A',
    'Expected Qty': r.expected_quantity,
    'Received Qty': r.received_quantity,
    'Missing Qty': r.missing_quantity,
    'Damaged Qty': r.damaged_quantity,
    'Discrepancy Type': (r.discrepancy_type || 'none').replace(/_/g, ' ').toUpperCase(),
    'Status': r.status,
    'Notes / Remarks': r.notes || ''
  }));

  const headers = [
    'S.No', 'Record Number', 'Consignment ID', 'Receiving Date', 'Product Name',
    'Supplier / Vendor', 'Expected Qty', 'Received Qty', 'Missing Qty',
    'Damaged Qty', 'Discrepancy Type', 'Status', 'Notes / Remarks'
  ];

  const worksheet = rows.length > 0
    ? XLSX.utils.json_to_sheet(rows)
    : XLSX.utils.aoa_to_sheet([headers]);

  // Set column widths for readability
  worksheet['!cols'] = [
    { wch: 6 },  // S.No
    { wch: 16 }, // Record Number
    { wch: 14 }, // Consignment ID
    { wch: 14 }, // Date
    { wch: 30 }, // Product
    { wch: 25 }, // Supplier
    { wch: 12 }, // Expected
    { wch: 12 }, // Received
    { wch: 12 }, // Missing
    { wch: 12 }, // Damaged
    { wch: 20 }, // Discrepancy
    { wch: 16 }, // Status
    { wch: 40 }  // Notes
  ];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Receiving Records');

  // Generate buffer
  const buffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });
  return buffer;
}

// Generate standard CSV String
export function generateCsvReport(records) {
  const headers = [
    'Record Number',
    'Consignment ID',
    'Receiving Date',
    'Product Name',
    'Supplier',
    'Expected Quantity',
    'Received Quantity',
    'Missing Quantity',
    'Damaged Quantity',
    'Discrepancy Type',
    'Status',
    'Notes'
  ];

  const csvRows = [headers.join(',')];

  for (const r of records) {
    const row = [
      escapeCsv(r.record_number),
      escapeCsv(r.consignment_id),
      escapeCsv(r.receiving_date),
      escapeCsv(r.product_name),
      escapeCsv(r.supplier_name),
      r.expected_quantity,
      r.received_quantity,
      r.missing_quantity,
      r.damaged_quantity,
      escapeCsv(r.discrepancy_type),
      escapeCsv(r.status),
      escapeCsv(r.notes)
    ];
    csvRows.push(row.join(','));
  }

  return '\uFEFF' + csvRows.join('\r\n');
}

function escapeCsv(val) {
  if (val === null || val === undefined) return '""';
  const str = String(val).replace(/"/g, '""');
  return `"${str}"`;
}
