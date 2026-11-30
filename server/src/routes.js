import express from 'express';
import multer from 'multer';
import db, { generateRecordNumber, logActivity, seedSampleData, resetDb } from './db.js';
import { extractShipmentRecord } from './extractor.js';
import { validateRecordInput } from './validator.js';
import { generateExcelReport, generateCsvReport } from './exportService.js';
import {
  getVoiceEngineStatus,
  transcribeWithSaaras,
  synthesizeWithBulbul
} from './sarvamService.js';
import {
  generateAssistantResponse,
  getSaveConfirmationMessage,
  detectDominantLanguage,
  processConversationTurn,
  getOrCreateSession,
  resetSession,
  getSession
} from './conversationService.js';

const router = express.Router();

// Multer memory storage for voice uploads (max 25MB)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024 }
});

// 1. Health check
router.get('/health', (req, res) => {
  const voiceStatus = getVoiceEngineStatus();
  res.json({
    status: 'ok',
    service: 'DICHO Warehouse API',
    version: '1.0.0',
    voice_engine: voiceStatus.provider,
    sarvam_configured: voiceStatus.configured,
    timestamp: new Date().toISOString()
  });
});

// 2. Voice Engine Status (Configured vs Fallback)
router.get('/voice/status', (req, res) => {
  res.json(getVoiceEngineStatus());
});

// 3. Sarvam AI Speech-to-Text (Saaras v4)
router.post('/voice/transcribe', upload.single('audio'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'Audio file is required' });
    }
    if (!req.file.buffer || req.file.buffer.length < 50) {
      return res.status(400).json({
        error: 'Audio recording is empty or too short',
        message: 'No audio payload captured. Please tap the microphone and speak clearly.'
      });
    }

    const language = req.body.language || 'auto';
    const status = getVoiceEngineStatus();

    if (!status.configured || !status.stt_enabled) {
      return res.status(503).json({
        fallback: true,
        message: 'Sarvam AI STT is not configured. Browser Web Speech API or manual transcript fallback will be used.'
      });
    }

    const transcription = await transcribeWithSaaras(
      req.file.buffer,
      req.file.originalname || 'recording.webm',
      req.file.mimetype || 'audio/webm',
      language
    );

    res.json(transcription);
  } catch (err) {
    console.error('Transcription route error:', err);
    res.status(400).json({
      error: 'Failed to transcribe audio',
      message: err.message,
      fallback: Boolean(err.fallback)
    });
  }
});

// 4. Sarvam AI Text-to-Speech (Bulbul v4 Flash)
router.post('/voice/speak', async (req, res) => {
  try {
    const { text, language = 'en-IN' } = req.body;
    if (!text || !text.trim()) {
      return res.status(400).json({ error: 'Text to speak is required' });
    }

    const status = getVoiceEngineStatus();
    if (!status.configured || !status.tts_enabled) {
      return res.status(503).json({
        fallback: true,
        message: 'Sarvam AI TTS is not configured. Browser SpeechSynthesis will be used as fallback.'
      });
    }

    const { buffer, contentType } = await synthesizeWithBulbul(text, language);

    res.setHeader('Content-Type', contentType || 'audio/mpeg');
    res.setHeader('Content-Length', buffer.length);
    res.end(buffer);
  } catch (err) {
    console.error('TTS route error:', err.message);
    const statusCode = err.fallback ? 503 : 500;
    res.status(statusCode).json({
      error: 'Speech synthesis fallback',
      message: err.message,
      fallback: true,
      unsupported_language: Boolean(err.unsupportedLanguage)
    });
  }
});

// 5. Dashboard Statistics (100% computed from SQLite)
router.get('/stats', (req, res) => {
  try {
    const totalRow = db.prepare('SELECT COUNT(*) as total FROM receiving_records').get();
    const completeRow = db.prepare("SELECT COUNT(*) as count FROM receiving_records WHERE status = 'Complete'").get();
    const discrepancyRow = db.prepare("SELECT COUNT(*) as count FROM receiving_records WHERE status = 'Discrepancy'").get();
    const pendingRow = db.prepare("SELECT COUNT(*) as count FROM receiving_records WHERE status = 'Pending Review'").get();

    const totalExpectedRow = db.prepare('SELECT SUM(expected_quantity) as total FROM receiving_records').get();
    const totalReceivedRow = db.prepare('SELECT SUM(received_quantity) as total FROM receiving_records').get();
    const totalMissingRow = db.prepare('SELECT SUM(missing_quantity) as total FROM receiving_records').get();
    const totalDamagedRow = db.prepare('SELECT SUM(damaged_quantity) as total FROM receiving_records').get();

    res.json({
      total_records: totalRow.total,
      completed_records: completeRow.count,
      discrepancy_records: discrepancyRow.count,
      pending_records: pendingRow.count,
      total_expected_quantity: totalExpectedRow.total || 0,
      total_received_quantity: totalReceivedRow.total || 0,
      total_missing_quantity: totalMissingRow.total || 0,
      total_damaged_quantity: totalDamagedRow.total || 0
    });
  } catch (err) {
    console.error('Error fetching stats:', err);
    res.status(500).json({ error: 'Failed to compute dashboard metrics' });
  }
});

// 6. Multi-Turn Conversation & Local Deterministic Extraction Endpoint
router.post('/extract', (req, res) => {
  try {
    const transcript = req.body.transcript || req.body.text;
    const requestedLanguage = req.body.audio_language || req.body.language || 'en-IN';
    const sessionId = req.body.session_id || req.body.sessionId || null;

    if (!transcript) {
      return res.status(400).json({ error: 'Transcript is required' });
    }

    const result = processConversationTurn(sessionId, transcript, requestedLanguage);
    res.json(result);
  } catch (err) {
    console.error('Extraction error:', err);
    res.status(500).json({ error: 'Error extracting shipment data', message: err.message });
  }
});

// 7. Conversation Session Management
router.post('/conversation/session', (req, res) => {
  try {
    const { session_id, language = 'en-IN' } = req.body;
    const session = getOrCreateSession(session_id, language);
    res.json(session);
  } catch (err) {
    res.status(500).json({ error: 'Failed to create/get conversation session' });
  }
});

router.get('/conversation/session/:id', (req, res) => {
  const session = getSession(req.params.id);
  if (!session) {
    return res.status(404).json({ error: 'Session not found' });
  }
  res.json(session);
});

router.post('/conversation/reset', (req, res) => {
  try {
    const { session_id } = req.body;
    if (session_id) resetSession(session_id);
    res.json({ success: true, message: 'Session reset successfully' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to reset session' });
  }
});

// 4. List Receiving Records (with Search, Filter, Sort, Pagination)
router.get('/records', (req, res) => {
  try {
    const {
      search = '',
      status = '',
      date_from = '',
      date_to = '',
      discrepancy_type = '',
      sort = 'created_at',
      order = 'DESC',
      page = 1,
      limit = 25
    } = req.query;

    let query = 'SELECT * FROM receiving_records WHERE 1=1';
    const params = [];

    if (search) {
      query += ` AND (
        product_name LIKE ? OR 
        supplier_name LIKE ? OR 
        consignment_id LIKE ? OR 
        record_number LIKE ? OR
        notes LIKE ?
      )`;
      const s = `%${search}%`;
      params.push(s, s, s, s, s);
    }

    if (status) {
      query += ' AND status = ?';
      params.push(status);
    }

    if (discrepancy_type) {
      query += ' AND discrepancy_type = ?';
      params.push(discrepancy_type);
    }

    if (date_from) {
      query += ' AND receiving_date >= ?';
      params.push(date_from);
    }

    if (date_to) {
      query += ' AND receiving_date <= ?';
      params.push(date_to);
    }

    // Allowed sort columns
    const allowedSorts = ['created_at', 'receiving_date', 'expected_quantity', 'received_quantity', 'missing_quantity', 'status'];
    const sortCol = allowedSorts.includes(sort) ? sort : 'created_at';
    const sortOrder = order.toUpperCase() === 'ASC' ? 'ASC' : 'DESC';

    // Count query for pagination
    const countSql = query.replace('SELECT *', 'SELECT COUNT(*) as total');
    const totalCount = db.prepare(countSql).get(...params).total;

    // Apply sorting & pagination
    query += ` ORDER BY ${sortCol} ${sortOrder} LIMIT ? OFFSET ?`;
    const offset = (Math.max(1, parseInt(page, 10)) - 1) * parseInt(limit, 10);
    params.push(parseInt(limit, 10), offset);

    const records = db.prepare(query).all(...params);

    res.json({
      records,
      pagination: {
        total: totalCount,
        page: parseInt(page, 10),
        limit: parseInt(limit, 10),
        pages: Math.ceil(totalCount / parseInt(limit, 10))
      }
    });
  } catch (err) {
    console.error('Error listing records:', err);
    res.status(500).json({ error: 'Failed to retrieve receiving records' });
  }
});

// 5. Create Receiving Record
router.post('/records', (req, res) => {
  try {
    const validation = validateRecordInput(req.body);
    if (!validation.valid) {
      return res.status(400).json({ errors: validation.errors });
    }

    const data = validation.data;
    const record_number = req.body.record_number || generateRecordNumber();
    const now = new Date().toISOString();
    const today = data.receiving_date || now.split('T')[0];

    const stmt = db.prepare(`
      INSERT INTO receiving_records (
        record_number, product_name, supplier_name, consignment_id,
        expected_quantity, received_quantity, missing_quantity, damaged_quantity,
        discrepancy_type, receiving_date, notes, status, transcript, audio_language,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const result = stmt.run(
      record_number,
      data.product_name,
      data.supplier_name || '',
      data.consignment_id || '',
      data.expected_quantity,
      data.received_quantity,
      data.missing_quantity,
      data.damaged_quantity,
      data.discrepancy_type,
      today,
      data.notes || '',
      data.status,
      data.transcript || '',
      data.audio_language || 'en-IN',
      now,
      now
    );

    const newId = result.lastInsertRowid;
    const createdRecord = db.prepare('SELECT * FROM receiving_records WHERE id = ?').get(newId);

    // If discrepancy, create review entry
    if (createdRecord.status === 'Discrepancy' || createdRecord.status === 'Pending Review') {
      db.prepare(`
        INSERT INTO discrepancy_reviews (receiving_record_id, review_status, review_notes, reviewer_name, created_at)
        VALUES (?, 'Pending Review', 'Awaiting review verification', ?, ?)
      `).run(newId, 'Warehouse Supervisor', now);

      logActivity(
        'discrepancy_flagged',
        `Discrepancy flagged (${createdRecord.missing_quantity + createdRecord.damaged_quantity} items)`,
        `${createdRecord.product_name} - ${createdRecord.consignment_id || createdRecord.record_number}`,
        'error',
        newId
      );
    } else {
      logActivity(
        'record_created',
        `Receiving report for ${createdRecord.consignment_id || createdRecord.record_number}`,
        `${createdRecord.product_name} (${createdRecord.received_quantity} items)`,
        'success',
        newId
      );
    }

    if (req.body.session_id) {
      const session = getSession(req.body.session_id);
      if (session) {
        session.session_status = 'saved';
        session.saved_record_id = newId;
        session.saved_record = createdRecord;
      }
    }

    const confirmation_message = getSaveConfirmationMessage(createdRecord.record_number, createdRecord.audio_language);
    res.status(201).json({
      ...createdRecord,
      confirmation_message
    });
  } catch (err) {
    console.error('Error creating record:', err);
    res.status(500).json({ error: 'Failed to create receiving record' });
  }
});

// 6. Get Single Record & Goods Received Note (GRN)
router.get('/records/:id', (req, res) => {
  try {
    const record = db.prepare('SELECT * FROM receiving_records WHERE id = ?').get(req.params.id);
    if (!record) {
      return res.status(404).json({ error: 'Record not found' });
    }

    const reviews = db.prepare('SELECT * FROM discrepancy_reviews WHERE receiving_record_id = ? ORDER BY created_at DESC').all(req.params.id);
    const settings = db.prepare('SELECT * FROM application_settings WHERE id = 1').get();

    res.json({
      record,
      reviews,
      settings
    });
  } catch (err) {
    console.error('Error retrieving record:', err);
    res.status(500).json({ error: 'Failed to retrieve record' });
  }
});

// 7. Update Record
router.put('/records/:id', (req, res) => {
  try {
    const existing = db.prepare('SELECT * FROM receiving_records WHERE id = ?').get(req.params.id);
    if (!existing) {
      return res.status(404).json({ error: 'Record not found' });
    }

    const validation = validateRecordInput({
      ...existing,
      ...req.body,
      // Recompute discrepancy_type and status from updated quantities unless explicitly overridden
      discrepancy_type: req.body.discrepancy_type !== undefined ? req.body.discrepancy_type : undefined,
      status: req.body.status !== undefined ? req.body.status : undefined
    });
    if (!validation.valid) {
      return res.status(400).json({ errors: validation.errors });
    }

    const data = validation.data;
    const now = new Date().toISOString();

    db.prepare(`
      UPDATE receiving_records SET
        product_name = ?,
        supplier_name = ?,
        consignment_id = ?,
        expected_quantity = ?,
        received_quantity = ?,
        missing_quantity = ?,
        damaged_quantity = ?,
        discrepancy_type = ?,
        receiving_date = ?,
        notes = ?,
        status = ?,
        transcript = ?,
        audio_language = ?,
        updated_at = ?
      WHERE id = ?
    `).run(
      data.product_name,
      data.supplier_name,
      data.consignment_id,
      data.expected_quantity,
      data.received_quantity,
      data.missing_quantity,
      data.damaged_quantity,
      data.discrepancy_type,
      data.receiving_date,
      data.notes,
      data.status,
      data.transcript,
      data.audio_language,
      now,
      req.params.id
    );

    const updated = db.prepare('SELECT * FROM receiving_records WHERE id = ?').get(req.params.id);
    logActivity('record_updated', `Record ${updated.record_number} updated`, `${updated.product_name}`, 'info', updated.id);

    res.json(updated);
  } catch (err) {
    console.error('Error updating record:', err);
    res.status(500).json({ error: 'Failed to update record' });
  }
});

// 8. Delete Record
router.delete('/records/:id', (req, res) => {
  try {
    const existing = db.prepare('SELECT * FROM receiving_records WHERE id = ?').get(req.params.id);
    if (!existing) {
      return res.status(404).json({ error: 'Record not found' });
    }

    // Cascade deletion of any reviews or activity logs referencing this deleted record
    db.prepare('DELETE FROM discrepancy_reviews WHERE receiving_record_id = ?').run(req.params.id);
    db.prepare('DELETE FROM activity_logs WHERE record_id = ?').run(req.params.id);
    db.prepare('DELETE FROM receiving_records WHERE id = ?').run(req.params.id);

    // Note: Do NOT log 'record_deleted' to activity_logs to prevent deleted records appearing in operational activity
    res.json({ message: 'Record deleted successfully', id: req.params.id });
  } catch (err) {
    console.error('Error deleting record:', err);
    res.status(500).json({ error: 'Failed to delete record' });
  }
});

// 9. Discrepancies Listing
router.get('/discrepancies', (req, res) => {
  try {
    const discrepancies = db.prepare(`
      SELECT r.*, dr.review_status, dr.review_notes, dr.reviewer_name, dr.reviewed_at
      FROM receiving_records r
      LEFT JOIN (
        SELECT d1.* FROM discrepancy_reviews d1
        INNER JOIN (
          SELECT receiving_record_id, MAX(created_at) as max_created
          FROM discrepancy_reviews
          GROUP BY receiving_record_id
        ) d2 ON d1.receiving_record_id = d2.receiving_record_id AND d1.created_at = d2.max_created
      ) dr ON r.id = dr.receiving_record_id
      WHERE r.status = 'Discrepancy' OR r.missing_quantity > 0 OR r.damaged_quantity > 0 OR r.discrepancy_type != 'none'
      ORDER BY r.created_at DESC
    `).all();

    res.json(discrepancies);
  } catch (err) {
    console.error('Error fetching discrepancies:', err);
    res.status(500).json({ error: 'Failed to retrieve discrepancies' });
  }
});

// 10. Review Discrepancy (Supervisor sign-off)
router.post('/discrepancies/:id/review', (req, res) => {
  try {
    const record = db.prepare('SELECT * FROM receiving_records WHERE id = ?').get(req.params.id);
    if (!record) {
      return res.status(404).json({ error: 'Record not found' });
    }

    const { review_status = 'Resolved', review_notes = '', reviewer_name = 'Warehouse Supervisor' } = req.body;
    const now = new Date().toISOString();

    db.prepare(`
      INSERT INTO discrepancy_reviews (receiving_record_id, review_status, review_notes, reviewer_name, reviewed_at, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(record.id, review_status, review_notes, reviewer_name, now, now);

    // If marked Resolved, update receiving_records status if requested
    if (review_status === 'Resolved') {
      db.prepare("UPDATE receiving_records SET status = 'Complete', updated_at = ? WHERE id = ?").run(now, record.id);
    }

    logActivity(
      'discrepancy_reviewed',
      `Discrepancy reviewed for ${record.record_number}`,
      `Status: ${review_status} by ${reviewer_name}`,
      'success',
      record.id
    );

    res.json({ message: 'Discrepancy review saved', review_status, reviewed_at: now });
  } catch (err) {
    console.error('Error reviewing discrepancy:', err);
    res.status(500).json({ error: 'Failed to save discrepancy review' });
  }
});

// 11. Activity Logs
router.get('/activity', (req, res) => {
  try {
    const limit = parseInt(req.query.limit || 15, 10);
    // Return only active operational logs for existing records or general system logs
    const logs = db.prepare(`
      SELECT a.* FROM activity_logs a
      LEFT JOIN receiving_records r ON a.record_id = r.id
      WHERE a.type != 'record_deleted'
        AND (a.record_id IS NULL OR r.id IS NOT NULL)
      ORDER BY a.created_at DESC
      LIMIT ?
    `).all(limit);
    res.json(logs);
  } catch (err) {
    console.error('Error fetching activity:', err);
    res.status(500).json({ error: 'Failed to retrieve activity' });
  }
});

// 12. Export to Excel (.xlsx)
router.get('/reports/export/excel', (req, res) => {
  try {
    const { status = '', date_from = '', date_to = '' } = req.query;
    let query = 'SELECT * FROM receiving_records WHERE 1=1';
    const params = [];

    if (status) {
      query += ' AND status = ?';
      params.push(status);
    }
    if (date_from) {
      query += ' AND receiving_date >= ?';
      params.push(date_from);
    }
    if (date_to) {
      query += ' AND receiving_date <= ?';
      params.push(date_to);
    }

    query += ' ORDER BY created_at DESC';
    const records = db.prepare(query).all(...params);

    const settings = db.prepare('SELECT * FROM application_settings WHERE id = 1').get();
    const buffer = generateExcelReport(records, { warehouse: settings?.warehouse_name });

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename=DICHO_Receiving_Report_${new Date().toISOString().split('T')[0]}.xlsx`);
    res.end(buffer);
  } catch (err) {
    console.error('Error generating Excel export:', err);
    res.status(500).json({ error: 'Failed to generate Excel report' });
  }
});

// 13. Export to CSV (.csv)
router.get('/reports/export/csv', (req, res) => {
  try {
    const { status = '', date_from = '', date_to = '' } = req.query;
    let query = 'SELECT * FROM receiving_records WHERE 1=1';
    const params = [];

    if (status) {
      query += ' AND status = ?';
      params.push(status);
    }
    if (date_from) {
      query += ' AND receiving_date >= ?';
      params.push(date_from);
    }
    if (date_to) {
      query += ' AND receiving_date <= ?';
      params.push(date_to);
    }

    query += ' ORDER BY created_at DESC';
    const records = db.prepare(query).all(...params);

    const csvContent = generateCsvReport(records);

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename=DICHO_Receiving_Report_${new Date().toISOString().split('T')[0]}.csv`);
    res.send(csvContent);
  } catch (err) {
    console.error('Error generating CSV export:', err);
    res.status(500).json({ error: 'Failed to generate CSV report' });
  }
});

// 14. Application Settings
router.get('/settings', (req, res) => {
  try {
    const settings = db.prepare('SELECT * FROM application_settings WHERE id = 1').get();
    res.json(settings);
  } catch (err) {
    console.error('Error fetching settings:', err);
    res.status(500).json({ error: 'Failed to fetch settings' });
  }
});

router.put('/settings', (req, res) => {
  try {
    const { warehouse_name, default_language, user_display_name, user_role, date_format, number_format } = req.body;
    const now = new Date().toISOString();

    db.prepare(`
      UPDATE application_settings SET
        warehouse_name = COALESCE(?, warehouse_name),
        default_language = COALESCE(?, default_language),
        user_display_name = COALESCE(?, user_display_name),
        user_role = COALESCE(?, user_role),
        date_format = COALESCE(?, date_format),
        number_format = COALESCE(?, number_format),
        updated_at = ?
      WHERE id = 1
    `).run(warehouse_name, default_language, user_display_name, user_role, date_format, number_format, now);

    const updated = db.prepare('SELECT * FROM application_settings WHERE id = 1').get();
    res.json(updated);
  } catch (err) {
    console.error('Error updating settings:', err);
    res.status(500).json({ error: 'Failed to update settings' });
  }
});

// 15. Demo Sample Data Seeding / Reset
router.post('/seed', (req, res) => {
  try {
    const force = req.body && req.body.force !== undefined ? req.body.force : true;
    const result = seedSampleData(force);
    res.json(result);
  } catch (err) {
    console.error('Error seeding data:', err);
    res.status(500).json({ error: 'Failed to seed sample data' });
  }
});

router.post('/reset', (req, res) => {
  try {
    const result = resetDb();
    res.json(result);
  } catch (err) {
    console.error('Error resetting database:', err);
    res.status(500).json({ error: 'Failed to reset database' });
  }
});

export default router;
