import test from 'node:test';
import assert from 'node:assert';
import db from '../src/db.js';
import {
  processConversationTurn,
  getOrCreateSession,
  resetSession,
  detectDominantLanguage,
  detectIntent
} from '../src/conversationService.js';
import { generateCsvReport, generateExcelReport } from '../src/exportService.js';

test('1. First voice turn successfully extracts shipment and initializes session', () => {
  const sessionId = `test_sess_1_${Date.now()}`;
  const turn1 = '500 T-shirts రావాలి. Physical count లో 400 మాత్రమే వచ్చాయి. 100 missing ఉన్నాయి. Discrepancy report లో add చేయి.';

  const res1 = processConversationTurn(sessionId, turn1, 'auto');
  assert.strictEqual(res1.success, true);
  assert.strictEqual(res1.session_id, sessionId);
  assert.strictEqual(res1.detected_language, 'te-IN');
  assert.strictEqual(res1.data.expected_quantity, 500);
  assert.strictEqual(res1.data.received_quantity, 400);
  assert.strictEqual(res1.data.missing_quantity, 100);
  assert.strictEqual(res1.data.damaged_quantity, 0);
  assert.strictEqual(res1.data.product_name, 'T-Shirts');
  assert.strictEqual(res1.data.status, 'Discrepancy');
  assert.strictEqual(res1.data.discrepancy_type, 'short_shipment');
  assert.ok(res1.assistant_response.includes('500'));
  assert.ok(res1.assistant_response.includes('400'));
  assert.ok(res1.assistant_response.includes('100'));
  assert.ok(res1.assistant_response.includes('డిస్క్రెపెన్సీ'));
});

test('2. Second voice turn succeeds and confirms discrepancy report without losing context', () => {
  const sessionId = `test_sess_2_${Date.now()}`;
  const turn1 = '500 T-shirts రావాలి. Physical count లో 400 మాత్రమే వచ్చాయి. 100 missing ఉన్నాయి. Discrepancy report లో add చేయి.';
  processConversationTurn(sessionId, turn1, 'auto');

  // Turn 2: User says "అవును, తయారు చేయి."
  const turn2 = 'అవును, తయారు చేయి.';
  const res2 = processConversationTurn(sessionId, turn2, 'auto');

  assert.strictEqual(res2.success, true);
  assert.strictEqual(res2.action, 'confirmed');
  assert.strictEqual(res2.detected_language, 'te-IN');
  assert.strictEqual(res2.data.expected_quantity, 500);
  assert.strictEqual(res2.data.received_quantity, 400);
  assert.strictEqual(res2.data.missing_quantity, 100);
  // Must NOT ask for expected or received quantity!
  assert.strictEqual(res2.assistant_response.includes('ఎన్ని పీసులు రావాలి'), false);
  assert.ok(res2.assistant_response.includes('డిస్క్రెపెన్సీ రిపోర్ట్'));
});

test('3. Third voice turn executes save instruction and persists to SQLite', () => {
  const sessionId = `test_sess_3_${Date.now()}`;
  processConversationTurn(sessionId, '500 T-shirts రావాలి. Physical count లో 400 మాత్రమే వచ్చాయి. 100 missing ఉన్నాయి.', 'auto');
  processConversationTurn(sessionId, 'అవును, తయారు చేయి.', 'auto');

  // Turn 3: User says "ఇప్పుడు save చేయి."
  const turn3 = 'ఇప్పుడు save చేయి.';
  const res3 = processConversationTurn(sessionId, turn3, 'auto');

  assert.strictEqual(res3.success, true);
  assert.strictEqual(res3.action, 'saved');
  assert.ok(res3.record);
  assert.ok(res3.record.id > 0);
  assert.strictEqual(res3.record.product_name, 'T-Shirts');
  assert.strictEqual(res3.record.expected_quantity, 500);
  assert.strictEqual(res3.record.received_quantity, 400);
  assert.strictEqual(res3.record.missing_quantity, 100);
  assert.strictEqual(res3.record.status, 'Discrepancy');

  // Verify in SQLite database directly
  const row = db.prepare('SELECT * FROM receiving_records WHERE id = ?').get(res3.record.id);
  assert.ok(row);
  assert.strictEqual(row.expected_quantity, 500);
  assert.strictEqual(row.received_quantity, 400);
  assert.strictEqual(row.missing_quantity, 100);
});

test('4. Intent detection accurately classifies save, confirm, and cancel', () => {
  assert.strictEqual(detectIntent('ఇప్పుడు save చేయి', 'te-IN'), 'save');
  assert.strictEqual(detectIntent('సేవ్ చేయి', 'te-IN'), 'save');
  assert.strictEqual(detectIntent('अब सेव करो', 'hi-IN'), 'save');
  assert.strictEqual(detectIntent('save it now', 'en-IN'), 'save');

  assert.strictEqual(detectIntent('అవును, తయారు చేయి', 'te-IN'), 'confirm');
  assert.strictEqual(detectIntent('నమోదు చేయి', 'te-IN'), 'confirm');
  assert.strictEqual(detectIntent('हाँ, तैयार करो', 'hi-IN'), 'confirm');
  assert.strictEqual(detectIntent('yes prepare report', 'en-IN'), 'confirm');

  assert.strictEqual(detectIntent('వద్దు రద్దు చేయి', 'te-IN'), 'cancel');
  assert.strictEqual(detectIntent('cancel record', 'en-IN'), 'cancel');
});

test('5. Second voice turn answering missing clarification does not overwrite existing counts', () => {
  const sessionId = `test_sess_clarify_${Date.now()}`;
  // Turn 1: Only received quantity stated
  const res1 = processConversationTurn(sessionId, '500 cartons received.', 'en-IN');
  assert.strictEqual(res1.data.received_quantity, 500);
  assert.strictEqual(res1.data.expected_quantity, 0);

  // Turn 2: User answers expected quantity: "Invoice has 600"
  const res2 = processConversationTurn(sessionId, 'Invoice has 600 pieces expected.', 'en-IN');
  assert.strictEqual(res2.data.expected_quantity, 600);
  assert.strictEqual(res2.data.received_quantity, 500); // Retained from Turn 1!
  assert.strictEqual(res2.data.missing_quantity, 100);  // Deterministically calculated: 600 - 500 = 100
  assert.strictEqual(res2.data.status, 'Discrepancy');
});

test('6. Multiple consecutive voice turns preserve conversation context across 4 turns', () => {
  const sessionId = `test_sess_multi_${Date.now()}`;
  processConversationTurn(sessionId, 'Consignment from Vardhman Textiles arrived today.', 'en-IN');
  const res2 = processConversationTurn(sessionId, 'It has 1000 safety helmets.', 'en-IN');
  assert.strictEqual(res2.data.supplier_name, 'Vardhman Textiles');
  assert.strictEqual(res2.data.product_name, 'Safety Helmets');

  const res3 = processConversationTurn(sessionId, 'All 1000 were received in good condition.', 'en-IN');
  assert.strictEqual(res3.data.expected_quantity, 1000);
  assert.strictEqual(res3.data.received_quantity, 1000);
  assert.strictEqual(res3.data.missing_quantity, 0);
  assert.strictEqual(res3.data.status, 'Complete');

  const res4 = processConversationTurn(sessionId, 'Confirm and save this record.', 'en-IN');
  assert.strictEqual(res4.action, 'saved');
  assert.strictEqual(res4.record.product_name, 'Safety Helmets');
  assert.strictEqual(res4.record.supplier_name, 'Vardhman Textiles');
});

test('7. Telugu input retains Telugu response language across all turns', () => {
  const sessionId = `test_sess_te_${Date.now()}`;
  const res1 = processConversationTurn(sessionId, '500 T-shirts రావాలి. 400 వచ్చాయి.', 'te-IN');
  assert.strictEqual(res1.detected_language, 'te-IN');
  assert.ok(/[\u0C00-\u0C7F]/.test(res1.assistant_response));

  const res2 = processConversationTurn(sessionId, 'అవును, తయారు చేయి.', 'te-IN');
  assert.strictEqual(res2.detected_language, 'te-IN');
  assert.ok(/[\u0C00-\u0C7F]/.test(res2.assistant_response));

  const res3 = processConversationTurn(sessionId, 'ఇప్పుడు save చేయి.', 'te-IN');
  assert.strictEqual(res3.detected_language, 'te-IN');
  assert.ok(/[\u0C00-\u0C7F]/.test(res3.assistant_response));
});

test('8. Hindi input retains Hindi response language across all turns', () => {
  const sessionId = `test_sess_hi_${Date.now()}`;
  const res1 = processConversationTurn(sessionId, 'आज 600 टी-शर्ट आने थे, लेकिन 500 ही मिले। 100 पीस कम हैं।', 'hi-IN');
  assert.strictEqual(res1.detected_language, 'hi-IN');
  assert.ok(/[\u0900-\u097F]/.test(res1.assistant_response));

  const res2 = processConversationTurn(sessionId, 'हाँ, तैयार करो।', 'hi-IN');
  assert.strictEqual(res2.detected_language, 'hi-IN');
  assert.ok(/[\u0900-\u097F]/.test(res2.assistant_response));

  const res3 = processConversationTurn(sessionId, 'अब सेव करो।', 'hi-IN');
  assert.strictEqual(res3.detected_language, 'hi-IN');
  assert.ok(/[\u0900-\u097F]/.test(res3.assistant_response));
});

test('9. English input retains English response language across all turns', () => {
  const sessionId = `test_sess_en_${Date.now()}`;
  const res1 = processConversationTurn(sessionId, 'Received 250 bags of Basmati rice. Five bags are damaged.', 'en-IN');
  assert.strictEqual(res1.detected_language, 'en-IN');
  assert.ok(res1.assistant_response.includes('Basmati Rice'));

  const res2 = processConversationTurn(sessionId, 'Yes, prepare the report.', 'en-IN');
  assert.strictEqual(res2.detected_language, 'en-IN');
  assert.ok(res2.assistant_response.includes('Discrepancy report'));

  const res3 = processConversationTurn(sessionId, 'Save it now.', 'en-IN');
  assert.strictEqual(res3.detected_language, 'en-IN');
  assert.ok(res3.assistant_response.includes('confirmed and saved'));
});

test('10. Expected 500 and received 400 deterministically produces 100 missing', () => {
  const sessionId = `test_sess_calc_${Date.now()}`;
  const res = processConversationTurn(sessionId, 'Expected 500 units, physically counted 400 units.', 'en-IN');
  assert.strictEqual(res.data.expected_quantity, 500);
  assert.strictEqual(res.data.received_quantity, 400);
  assert.strictEqual(res.data.missing_quantity, 100);
  assert.strictEqual(res.data.damaged_quantity, 0);
  assert.strictEqual(res.data.status, 'Discrepancy');
  assert.strictEqual(res.data.discrepancy_type, 'short_shipment');
});

test('11. The assistant does not ask for an already-known expected quantity', () => {
  const sessionId = `test_sess_noknown_${Date.now()}`;
  const res = processConversationTurn(sessionId, '500 T-shirts రావాలి. Physical count లో 400 మాత్రమే వచ్చాయి. 100 missing ఉన్నాయి.', 'te-IN');
  // It must ask whether to prepare discrepancy report, NOT ask how many were expected
  assert.strictEqual(res.assistant_response.includes('ఎన్ని పీసులు రావాలి'), false);
  assert.strictEqual(res.assistant_response.includes('ఎన్ని వచ్చాయి'), false);
  assert.ok(res.assistant_response.includes('డిస్క్రెపెన్సీ'));
});

test('12. A spoken confirmation saves the existing draft rather than creating a second record', () => {
  const sessionId = `test_sess_dup_${Date.now()}`;
  const initialCount = db.prepare('SELECT COUNT(*) as count FROM receiving_records').get().count;

  processConversationTurn(sessionId, '500 T-shirts రావాలి. 400 వచ్చాయి. 100 missing.', 'te-IN');
  processConversationTurn(sessionId, 'అవును, తయారు చేయి.', 'te-IN');
  processConversationTurn(sessionId, 'ఇప్పుడు save చేయి.', 'te-IN');

  const afterFirstSaveCount = db.prepare('SELECT COUNT(*) as count FROM receiving_records').get().count;
  assert.strictEqual(afterFirstSaveCount, initialCount + 1);

  // If user says "సేవ్ చేయి" again in the same session, it must NOT duplicate
  const duplicateTurn = processConversationTurn(sessionId, 'ఇప్పుడు save చేయి.', 'te-IN');
  assert.strictEqual(duplicateTurn.action, 'already_saved');

  const finalCount = db.prepare('SELECT COUNT(*) as count FROM receiving_records').get().count;
  assert.strictEqual(finalCount, afterFirstSaveCount); // No duplicate record created!
});

test('13. Optional missing fields (supplier, consignment) do not block record creation', () => {
  const sessionId = `test_sess_optional_${Date.now()}`;
  const res = processConversationTurn(sessionId, 'Received 300 boxes of LED lights. All 300 intact.', 'en-IN');
  assert.strictEqual(res.data.expected_quantity, 300);
  assert.strictEqual(res.data.received_quantity, 300);
  assert.strictEqual(res.data.status, 'Complete');

  const saveRes = processConversationTurn(sessionId, 'Save record now.', 'en-IN');
  assert.strictEqual(saveRes.action, 'saved');
  assert.ok(saveRes.record.id > 0);
  assert.strictEqual(saveRes.record.supplier_name, ''); // Supplier was optional
});

test('14. Existing Excel and CSV exports include newly saved multi-turn records', async () => {
  let records = db.prepare('SELECT * FROM receiving_records ORDER BY id DESC LIMIT 5').all();
  if (records.length === 0) {
    const sId = `export_seed_${Date.now()}`;
    processConversationTurn(sId, '500 T-shirts రావాలి. 400 వచ్చాయి.', 'te-IN');
    processConversationTurn(sId, 'ఇప్పుడు save చేయి.', 'te-IN');
    records = db.prepare('SELECT * FROM receiving_records ORDER BY id DESC LIMIT 5').all();
  }
  assert.ok(records.length > 0);

  const csv = generateCsvReport(records);
  assert.ok(csv.includes('Record Number'));
  assert.ok(csv.includes('Product Name'));
  assert.ok(csv.includes('Expected'));
  assert.ok(csv.includes('Received'));
  assert.ok(csv.includes('Missing'));

  const excelBuffer = await generateExcelReport(records, { warehouse_name: 'Test Hub' });
  assert.ok(excelBuffer);
  assert.ok(Buffer.isBuffer(excelBuffer));
  assert.ok(excelBuffer.length > 100);
});

test('15. Final Acceptance Scenario runs end-to-end exactly as specified', () => {
  const sessionId = `final_acceptance_${Date.now()}`;

  // Turn 1
  const t1 = '500 T-shirts రావాలి. Physical count లో 400 మాత్రమే వచ్చాయి. 100 missing ఉన్నాయి. Discrepancy report లో add చేయి.';
  const r1 = processConversationTurn(sessionId, t1, 'auto');
  assert.strictEqual(r1.detected_language, 'te-IN');
  assert.strictEqual(r1.data.product_name, 'T-Shirts');
  assert.strictEqual(r1.data.expected_quantity, 500);
  assert.strictEqual(r1.data.received_quantity, 400);
  assert.strictEqual(r1.data.missing_quantity, 100);
  assert.strictEqual(r1.data.status, 'Discrepancy');
  assert.ok(r1.assistant_response.includes('డిస్క్రెపెన్సీ రిపోర్ట్ తయారు చేయనా'));

  // Turn 2
  const t2 = 'అవును, తయారు చేయి.';
  const r2 = processConversationTurn(sessionId, t2, 'auto');
  assert.strictEqual(r2.action, 'confirmed');
  assert.strictEqual(r2.data.expected_quantity, 500);
  assert.strictEqual(r2.data.received_quantity, 400);
  assert.ok(r2.assistant_response.includes('డిస్క్రెపెన్సీ రిపోర్ట్ సిద్ధంగా ఉంది'));
  assert.ok(r2.assistant_response.includes('సేవ్ చేయనా'));

  // Turn 3
  const t3 = 'ఇప్పుడు save చేయి.';
  const r3 = processConversationTurn(sessionId, t3, 'auto');
  assert.strictEqual(r3.action, 'saved');
  assert.ok(r3.record.id > 0);
  assert.strictEqual(r3.record.expected_quantity, 500);
  assert.strictEqual(r3.record.received_quantity, 400);
  assert.strictEqual(r3.record.missing_quantity, 100);

  // Verify record is queryable
  const dbRecord = db.prepare('SELECT * FROM receiving_records WHERE id = ?').get(r3.record.id);
  assert.ok(dbRecord);
  assert.strictEqual(dbRecord.product_name, 'T-Shirts');
  assert.strictEqual(dbRecord.status, 'Discrepancy');
});

test('16. Regression: Saved shipment closes intake and does NOT leak 1000 T-Shirts into next shipment', () => {
  const sessionId = `test_sess_no_leak_${Date.now()}`;

  // Shipment A: 500 T-Shirts, save via voice
  const a1 = processConversationTurn(sessionId, '500 T-shirts expected and 500 received from Vardhman Textiles.', 'en-IN');
  assert.strictEqual(a1.data.product_name, 'T-Shirts');
  assert.strictEqual(a1.data.expected_quantity, 500);
  const a2 = processConversationTurn(sessionId, 'Save it now.', 'en-IN');
  assert.strictEqual(a2.action, 'saved');

  // Shipment B on the same sessionId: 100 safety helmets
  const b1 = processConversationTurn(sessionId, '100 safety helmets expected and 100 received.', 'en-IN');
  assert.strictEqual(b1.data.product_name, 'Safety Helmets');
  assert.strictEqual(b1.data.expected_quantity, 100);
  assert.strictEqual(b1.data.received_quantity, 100);
  assert.strictEqual(b1.data.supplier_name, '');

  // Shipment C on the same sessionId with generic product ("1000 cartons received") must NOT inherit T-Shirts or Safety Helmets
  processConversationTurn(sessionId, 'Save it now.', 'en-IN');
  const c1 = processConversationTurn(sessionId, 'Received 200 cartons.', 'en-IN');
  assert.notStrictEqual(c1.data.product_name, 'T-Shirts');
  assert.notStrictEqual(c1.data.product_name, 'Safety Helmets');
  assert.strictEqual(c1.data.received_quantity, 200);
});

test('17. Regression: Switching to a new product in an active session resets prior quantities and supplier', () => {
  const sessionId = `test_sess_switch_${Date.now()}`;
  const t1 = processConversationTurn(sessionId, 'Expected 500 T-Shirts from Vardhman Textiles, received 400.', 'en-IN');
  assert.strictEqual(t1.data.product_name, 'T-Shirts');
  assert.strictEqual(t1.data.expected_quantity, 500);

  // User starts describing a completely different product without saving first
  const t2 = processConversationTurn(sessionId, 'Expected 250 bags of Basmati rice, received 250.', 'en-IN');
  assert.strictEqual(t2.data.product_name, 'Basmati Rice');
  assert.strictEqual(t2.data.expected_quantity, 250);
  assert.strictEqual(t2.data.received_quantity, 250);
  assert.strictEqual(t2.data.missing_quantity, 0);
  assert.strictEqual(t2.data.supplier_name, '');
});

test('18. Regression: Active clarification retains product name across turns', () => {
  const sessionId = `test_sess_retain_${Date.now()}`;
  const t1 = processConversationTurn(sessionId, 'Received 250 bags of Basmati rice.', 'en-IN');
  assert.strictEqual(t1.data.product_name, 'Basmati Rice');
  assert.strictEqual(t1.data.received_quantity, 250);

  // Clarification answer with only quantity
  const t2 = processConversationTurn(sessionId, '300 were expected.', 'en-IN');
  assert.strictEqual(t2.data.product_name, 'Basmati Rice');
  assert.strictEqual(t2.data.expected_quantity, 300);
  assert.strictEqual(t2.data.received_quantity, 250);
  assert.strictEqual(t2.data.missing_quantity, 50);
});

test('19. Regression: Telugu temporal phrases with వేళ / వేల do not extract 1000', () => {
  const sessionId = `test_sess_telugu_vela_${Date.now()}`;
  const res = processConversationTurn(sessionId, 'ఈ వేళ Basmati rice 250 వచ్చాయి.', 'te-IN');
  assert.strictEqual(res.data.product_name, 'Basmati Rice');
  assert.strictEqual(res.data.received_quantity, 250);
  assert.notStrictEqual(res.data.expected_quantity, 1000);
  assert.notStrictEqual(res.data.received_quantity, 1000);
});

test('20. Regression: Session reset clears draft completely', () => {
  const sessionId = `test_sess_reset_${Date.now()}`;
  processConversationTurn(sessionId, 'Expected 600 T-Shirts, received 500.', 'en-IN');
  resetSession(sessionId);
  const fresh = processConversationTurn(sessionId, 'Received 100 safety helmets.', 'en-IN');
  assert.strictEqual(fresh.data.product_name, 'Safety Helmets');
  assert.strictEqual(fresh.data.received_quantity, 100);
  assert.notStrictEqual(fresh.data.expected_quantity, 600);
});
