import Database from 'better-sqlite3';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Data directory for SQLite file
const dataDir = process.env.DATA_DIR || path.join(__dirname, '..', 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const dbPath = path.join(dataDir, 'dicho.sqlite');
console.log(`[Database] Initializing SQLite at: ${dbPath}`);

const db = new Database(dbPath);

// Enable WAL mode for better concurrency and performance
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

// Initialize schema
export function initDb() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS receiving_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      record_number TEXT UNIQUE NOT NULL,
      product_name TEXT NOT NULL,
      supplier_name TEXT DEFAULT '',
      consignment_id TEXT DEFAULT '',
      expected_quantity INTEGER NOT NULL,
      received_quantity INTEGER NOT NULL,
      missing_quantity INTEGER NOT NULL DEFAULT 0,
      damaged_quantity INTEGER NOT NULL DEFAULT 0,
      discrepancy_type TEXT DEFAULT 'none',
      receiving_date TEXT NOT NULL,
      notes TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'Pending Review',
      transcript TEXT DEFAULT '',
      audio_language TEXT DEFAULT 'en-IN',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_records_date ON receiving_records(receiving_date);
    CREATE INDEX IF NOT EXISTS idx_records_status ON receiving_records(status);
    CREATE INDEX IF NOT EXISTS idx_records_consignment ON receiving_records(consignment_id);
    CREATE INDEX IF NOT EXISTS idx_records_supplier ON receiving_records(supplier_name);

    CREATE TABLE IF NOT EXISTS application_settings (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      warehouse_name TEXT NOT NULL DEFAULT 'Bhiwandi Central Hub, WH-04',
      default_language TEXT NOT NULL DEFAULT 'en-IN',
      user_display_name TEXT NOT NULL DEFAULT 'Ravi Kumar',
      user_role TEXT NOT NULL DEFAULT 'Warehouse Staff',
      date_format TEXT NOT NULL DEFAULT 'DD/MM/YYYY',
      number_format TEXT NOT NULL DEFAULT 'en-IN',
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS discrepancy_reviews (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      receiving_record_id INTEGER NOT NULL,
      review_status TEXT NOT NULL DEFAULT 'Pending Review',
      review_notes TEXT DEFAULT '',
      reviewer_name TEXT DEFAULT '',
      reviewed_at TEXT,
      created_at TEXT NOT NULL,
      FOREIGN KEY (receiving_record_id) REFERENCES receiving_records(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_reviews_record ON discrepancy_reviews(receiving_record_id);

    CREATE TABLE IF NOT EXISTS activity_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      type TEXT NOT NULL,
      title TEXT NOT NULL,
      description TEXT DEFAULT '',
      severity TEXT DEFAULT 'info',
      record_id INTEGER,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_activity_created ON activity_logs(created_at);
  `);

  // Initialize default settings if not exists
  const existingSettings = db.prepare('SELECT * FROM application_settings WHERE id = 1').get();
  if (!existingSettings) {
    const now = new Date().toISOString();
    db.prepare(`
      INSERT INTO application_settings (id, warehouse_name, default_language, user_display_name, user_role, date_format, number_format, updated_at)
      VALUES (1, 'Bhiwandi Central Hub, WH-04', 'en-IN', 'Ravi Kumar', 'Warehouse Staff', 'DD/MM/YYYY', 'en-IN', ?)
    `).run(now);
  }
}

// Activity logger helper
export function logActivity(type, title, description = '', severity = 'info', recordId = null) {
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO activity_logs (type, title, description, severity, record_id, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(type, title, description, severity, recordId, now);
}

// Helper to generate next sequential record number (e.g. REC-2026-0001)
export function generateRecordNumber() {
  const year = new Date().getFullYear();
  const countRow = db.prepare('SELECT COUNT(*) as count FROM receiving_records').get();
  const nextNum = (countRow.count + 1).toString().padStart(4, '0');
  return `REC-${year}-${nextNum}`;
}

// Helper to seed realistic demo data
export function seedSampleData(force = false) {
  const count = db.prepare('SELECT COUNT(*) as count FROM receiving_records').get();
  if (!force && count.count >= 5) {
    return { message: 'Database already has full sample records', count: count.count };
  }

  const today = new Date().toISOString().split('T')[0];
  const now = new Date().toISOString();

  const sampleRecords = [
    {
      record_number: 'REC-2026-0001',
      consignment_id: 'CN-78462',
      product_name: 'Waffle T-Shirts (Black / M)',
      supplier_name: 'Vardhman Textiles Ltd',
      expected_quantity: 600,
      received_quantity: 500,
      missing_quantity: 100,
      damaged_quantity: 0,
      discrepancy_type: 'short_shipment',
      receiving_date: today,
      notes: 'Physical count verified twice with unloading supervisor. 1 carton (100 pcs) short.',
      status: 'Discrepancy',
      transcript: 'Today we received a shipment of 600 waffle T-shirts from Vardhman Textiles. We physically counted only 500 pieces. 100 pieces are missing. Consignment ID is CN-78462. Record this as a discrepancy.',
      audio_language: 'en-IN',
      created_at: new Date(Date.now() - 15 * 60 * 1000).toISOString(),
      updated_at: now
    },
    {
      record_number: 'REC-2026-0002',
      consignment_id: 'CN-78390',
      product_name: 'Basmati Rice Premium 25kg Bags',
      supplier_name: 'KRBL Agri Logistics',
      expected_quantity: 250,
      received_quantity: 245,
      missing_quantity: 0,
      damaged_quantity: 5,
      discrepancy_type: 'damaged_goods',
      receiving_date: today,
      notes: '5 bags punctured due to forklift handling during transit unloading. Grains spilled.',
      status: 'Discrepancy',
      transcript: 'KRBL Agri consignment 78390 delivered 250 bags expected. 245 in good condition, but 5 bags torn and damaged. Short 0, damaged 5.',
      audio_language: 'en-IN',
      created_at: new Date(Date.now() - 45 * 60 * 1000).toISOString(),
      updated_at: now
    },
    {
      record_number: 'REC-2026-0003',
      consignment_id: 'CN-78211',
      product_name: 'Industrial Safety Helmets (Yellow)',
      supplier_name: 'Karam Safety Solutions',
      expected_quantity: 400,
      received_quantity: 400,
      missing_quantity: 0,
      damaged_quantity: 0,
      discrepancy_type: 'none',
      receiving_date: today,
      notes: 'Complete shipment received in sealed cartons. Quality check passed.',
      status: 'Complete',
      transcript: 'Received Karam safety helmets consignment CN 78211. Total 400 pieces expected, physically counted 400 pieces. All cartons sealed, zero damages.',
      audio_language: 'en-IN',
      created_at: new Date(Date.now() - 2 * 3600 * 1000).toISOString(),
      updated_at: now
    },
    {
      record_number: 'REC-2026-0004',
      consignment_id: 'CN-78105',
      product_name: 'Corrugated Packing Boxes (Heavy Duty)',
      supplier_name: 'PackMaster India Pvt Ltd',
      expected_quantity: 1200,
      received_quantity: 1200,
      missing_quantity: 0,
      damaged_quantity: 0,
      discrepancy_type: 'none',
      receiving_date: today,
      notes: 'Palletized delivery, all 12 bundles accounted for.',
      status: 'Complete',
      transcript: 'Shipment from PackMaster India, 1200 corrugated boxes expected and all 1200 received without any issues. Consignment CN 78105.',
      audio_language: 'en-IN',
      created_at: new Date(Date.now() - 4 * 3600 * 1000).toISOString(),
      updated_at: now
    },
    {
      record_number: 'REC-2026-0005',
      consignment_id: 'CN-77988',
      product_name: 'LED Warehouse Bay Lights 100W',
      supplier_name: 'Havells Logistics Hub',
      expected_quantity: 150,
      received_quantity: 130,
      missing_quantity: 15,
      damaged_quantity: 5,
      discrepancy_type: 'short_and_damaged',
      receiving_date: today,
      notes: '15 units missing from master carton, 5 glass diffusers shattered in Transit box #2.',
      status: 'Pending Review',
      transcript: 'Havells lights delivery consignment 77988. Expected 150 bay lights. We received only 130 intact, 15 are missing and 5 broken damaged.',
      audio_language: 'en-IN',
      created_at: new Date(Date.now() - 6 * 3600 * 1000).toISOString(),
      updated_at: now
    }
  ];

  const insertStmt = db.prepare(`
    INSERT OR IGNORE INTO receiving_records (
      record_number, consignment_id, product_name, supplier_name,
      expected_quantity, received_quantity, missing_quantity, damaged_quantity,
      discrepancy_type, receiving_date, notes, status, transcript, audio_language,
      created_at, updated_at
    ) VALUES (
      @record_number, @consignment_id, @product_name, @supplier_name,
      @expected_quantity, @received_quantity, @missing_quantity, @damaged_quantity,
      @discrepancy_type, @receiving_date, @notes, @status, @transcript, @audio_language,
      @created_at, @updated_at
    )
  `);

  const insertMany = db.transaction((records) => {
    let inserted = 0;
    for (const r of records) {
      // Check if consignment or record number already exists
      const existing = db.prepare('SELECT id FROM receiving_records WHERE record_number = ? OR consignment_id = ?').get(r.record_number, r.consignment_id);
      if (existing) continue;

      const res = insertStmt.run(r);
      const recordId = res.lastInsertRowid;
      if (!recordId) continue;
      inserted++;
      
      if (r.status === 'Discrepancy' || r.status === 'Pending Review') {
        db.prepare(`
          INSERT INTO discrepancy_reviews (receiving_record_id, review_status, review_notes, reviewer_name, created_at)
          VALUES (?, 'Pending Review', 'Awaiting supplier credit note and replacement dispatch confirmation', 'Ravi Kumar', ?)
        `).run(recordId, r.created_at);

        logActivity(
          'discrepancy_flagged',
          `Discrepancy flagged (${r.missing_quantity + r.damaged_quantity} items)`,
          `${r.product_name} - ${r.consignment_id}`,
          'error',
          recordId
        );
      } else {
        logActivity(
          'record_created',
          `Receiving report for ${r.consignment_id || r.record_number}`,
          `${r.product_name} (${r.received_quantity} received)`,
          'success',
          recordId
        );
      }
    }
    return inserted;
  });

  const insertedCount = insertMany(sampleRecords);

  // Add stock update log
  logActivity('stock_updated', 'Stock updated in inventory', 'Warehouse location Bay 4-B reconciled', 'warning');

  return { message: 'Sample data seeded successfully', count: sampleRecords.length };
}

// Reset database for testing/clean state
export function resetDb() {
  db.exec(`
    DELETE FROM discrepancy_reviews;
    DELETE FROM activity_logs;
    DELETE FROM receiving_records;
  `);
  return { message: 'Database reset successfully' };
}

export default db;
