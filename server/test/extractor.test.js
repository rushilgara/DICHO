import test from 'node:test';
import assert from 'node:assert';
import { extractShipmentRecord, parseSpokenNumber, extractProduct, extractConsignmentId } from '../src/extractor.js';
import { generateAssistantResponse } from '../src/conversationService.js';

test('parseSpokenNumber converts numeric words, digits, and Indic numerals', () => {
  assert.strictEqual(parseSpokenNumber('600'), 600);
  assert.strictEqual(parseSpokenNumber('five hundred'), 500);
  assert.strictEqual(parseSpokenNumber('one thousand two hundred'), 1200);
  assert.strictEqual(parseSpokenNumber('chhe sau'), 600);
  assert.strictEqual(parseSpokenNumber('aidu vandalu'), 500);
  assert.strictEqual(parseSpokenNumber('ఆరు వందలు'), 600);
  assert.strictEqual(parseSpokenNumber('पाँच सौ'), 500);
  assert.strictEqual(parseSpokenNumber('౫౦౦'), 500);
  assert.strictEqual(parseSpokenNumber('६००'), 600);
});

test('extractShipmentRecord parses the prompt master scenario in English', () => {
  const transcript = "Today we received a shipment of 600 waffle T-shirts. We physically counted only 500 pieces. 100 pieces are missing. Record this as a discrepancy.";
  const result = extractShipmentRecord(transcript, 'en-IN');

  assert.strictEqual(result.success, true);
  assert.strictEqual(result.data.expected_quantity, 600);
  assert.strictEqual(result.data.received_quantity, 500);
  assert.strictEqual(result.data.missing_quantity, 100);
  assert.strictEqual(result.data.damaged_quantity, 0);
  assert.strictEqual(result.data.discrepancy_type, 'short_shipment');
  assert.strictEqual(result.data.status, 'Discrepancy');
  assert.ok(result.data.product_name.toLowerCase().includes('waffle t-shirt'));

  const responseText = generateAssistantResponse(result.data, 'en-IN');
  assert.ok(responseText.includes('600'));
  assert.ok(responseText.includes('500'));
  assert.ok(responseText.includes('100'));
  assert.ok(responseText.includes('discrepancy report'));
});

test('extractShipmentRecord parses the prompt master scenario in native Telugu script', () => {
  const transcript = "ఈరోజు 600 waffle T-shirts రావాలి. కానీ 500 మాత్రమే వచ్చాయి. 100 మిస్సింగ్.";
  const result = extractShipmentRecord(transcript, 'te-IN');

  assert.strictEqual(result.success, true);
  assert.strictEqual(result.data.expected_quantity, 600);
  assert.strictEqual(result.data.received_quantity, 500);
  assert.strictEqual(result.data.missing_quantity, 100);
  assert.strictEqual(result.data.damaged_quantity, 0);
  assert.strictEqual(result.data.discrepancy_type, 'short_shipment');
  assert.strictEqual(result.data.status, 'Discrepancy');

  const responseText = generateAssistantResponse(result.data, 'te-IN');
  assert.ok(responseText.includes('600'));
  assert.ok(responseText.includes('500'));
  assert.ok(responseText.includes('100'));
  assert.ok(responseText.includes('Discrepancy') || responseText.includes('డిస్క్రెపెన్సీ'));
});

test('extractShipmentRecord parses the prompt master scenario in native Hindi script', () => {
  const transcript = "आज 600 टी-शर्ट आने थे, लेकिन 500 ही आए। 100 पीस कम हैं।";
  const result = extractShipmentRecord(transcript, 'hi-IN');

  assert.strictEqual(result.success, true);
  assert.strictEqual(result.data.expected_quantity, 600);
  assert.strictEqual(result.data.received_quantity, 500);
  assert.strictEqual(result.data.missing_quantity, 100);
  assert.strictEqual(result.data.damaged_quantity, 0);
  assert.strictEqual(result.data.discrepancy_type, 'short_shipment');
  assert.strictEqual(result.data.status, 'Discrepancy');

  const responseText = generateAssistantResponse(result.data, 'hi-IN');
  assert.ok(responseText.includes('600'));
  assert.ok(responseText.includes('500'));
  assert.ok(responseText.includes('100'));
  assert.ok(responseText.includes('Discrepancy') || responseText.includes('डिस्क्रेपेंसी'));
});

test('extractShipmentRecord handles damaged goods scenario', () => {
  const transcript = "Consignment CN-78390 from KRBL Agri delivered 250 bags of Basmati Rice. Counted 245 in good condition, 5 bags damaged and torn.";
  const result = extractShipmentRecord(transcript, 'en-IN');

  assert.strictEqual(result.success, true);
  assert.strictEqual(result.data.consignment_id, 'CN-78390');
  assert.strictEqual(result.data.expected_quantity, 250);
  assert.strictEqual(result.data.received_quantity, 245);
  assert.strictEqual(result.data.damaged_quantity, 5);
  assert.strictEqual(result.data.missing_quantity, 0);
  assert.strictEqual(result.data.discrepancy_type, 'damaged_goods');
});

test('extractShipmentRecord handles perfect complete delivery', () => {
  const transcript = "Received delivery from PackMaster of 1200 Corrugated Boxes. All 1200 pieces physically counted and intact.";
  const result = extractShipmentRecord(transcript, 'en-IN');

  assert.strictEqual(result.success, true);
  assert.strictEqual(result.data.expected_quantity, 1200);
  assert.strictEqual(result.data.received_quantity, 1200);
  assert.strictEqual(result.data.missing_quantity, 0);
  assert.strictEqual(result.data.damaged_quantity, 0);
  assert.strictEqual(result.data.discrepancy_type, 'none');
  assert.strictEqual(result.data.status, 'Complete');
});

test('extractShipmentRecord identifies missing fields and suggests clarifications', () => {
  const transcript = "We unloaded waffle t-shirts today.";
  const result = extractShipmentRecord(transcript);

  assert.strictEqual(result.success, true);
  assert.ok(result.clarifications.length > 0);
  assert.ok(result.clarifications.some(c => c.includes('expected quantity')));
});

test('parseSpokenNumber handles valid Telugu thousands and rejects temporal వేళ/వేల', () => {
  assert.strictEqual(parseSpokenNumber('వెయ్యి'), 1000);
  assert.strictEqual(parseSpokenNumber('రెండు వేల'), 2000);
  assert.strictEqual(parseSpokenNumber('మూడు వేల'), 3000);
  assert.strictEqual(parseSpokenNumber('ఈ వేళ'), null);
  assert.strictEqual(parseSpokenNumber('వచ్చిన వేళ'), null);
  assert.strictEqual(parseSpokenNumber('రావాల్సిన వేల'), null);
  assert.strictEqual(parseSpokenNumber('ee vela'), null);
});
