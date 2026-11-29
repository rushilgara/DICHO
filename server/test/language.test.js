import test from 'node:test';
import assert from 'node:assert';
import { extractShipmentRecord } from '../src/extractor.js';
import {
  generateAssistantResponse,
  detectDominantLanguage,
  getSaveConfirmationMessage
} from '../src/conversationService.js';

test('detectDominantLanguage accurately detects Telugu, Hindi, and English', () => {
  // Native Telugu
  assert.strictEqual(
    detectDominantLanguage('ఈరోజు వచ్చిన consignment లో మొత్తం 600 waffle T-shirts రావాలి. కానీ physically count చేస్తే 500 మాత్రమే వచ్చాయి.'),
    'te-IN'
  );

  // Native Hindi
  assert.strictEqual(
    detectDominantLanguage('आज 500 चावल के बैग आने थे, लेकिन सिर्फ 480 मिले। 20 बैग कम हैं। इसकी रिपोर्ट बनाओ।'),
    'hi-IN'
  );

  // English
  assert.strictEqual(
    detectDominantLanguage('We expected 250 cartons of Basmati rice, received 245, and 5 cartons were damaged.'),
    'en-IN'
  );

  // Mixed Tenglish code-switching
  assert.strictEqual(
    detectDominantLanguage('Consignment lo 600 t-shirts ravalsindi, physically count chesthe 500 matrame vachayi.'),
    'te-IN'
  );

  // Mixed Hinglish code-switching
  assert.strictEqual(
    detectDominantLanguage('Shipment me 500 bags aane the, sirf 480 mile.'),
    'hi-IN'
  );
});

test('Telugu prompt master scenario produces exact Telugu-led response', () => {
  const text = 'ఈ కన్సైన్మెంట్లో 600 వాఫిల్ టీ షర్ట్స్ రావాలి. కానీ 500 మాత్రమే వచ్చాయి. 100 మిస్సింగ్ ఉన్నాయి.';
  const detected = detectDominantLanguage(text, 'auto');
  assert.strictEqual(detected, 'te-IN');

  const extracted = extractShipmentRecord(text, detected);
  assert.strictEqual(extracted.data.product_name, 'Waffle T-Shirts');
  assert.strictEqual(extracted.data.expected_quantity, 600);
  assert.strictEqual(extracted.data.received_quantity, 500);
  assert.strictEqual(extracted.data.missing_quantity, 100);
  assert.strictEqual(extracted.data.discrepancy_type, 'short_shipment');
  assert.strictEqual(extracted.data.status, 'Discrepancy');

  const response = generateAssistantResponse(extracted.data, detected, extracted.clarifications);
  assert.ok(response.includes('600'));
  assert.ok(response.includes('500'));
  assert.ok(response.includes('100'));
  assert.ok(response.includes('రావాల్సి') || response.includes('రావాలి'));
  assert.ok(response.includes('డిస్క్రెపెన్సీ'));
});

test('Damaged goods scenario without expected quantity still flags Damaged Goods', () => {
  const text = 'Received 250 bags of Basmati rice. Five bags are damaged.';
  const extracted = extractShipmentRecord(text, 'en-IN');
  assert.strictEqual(extracted.data.product_name, 'Basmati Rice');
  assert.strictEqual(extracted.data.received_quantity, 250);
  assert.strictEqual(extracted.data.damaged_quantity, 5);
  assert.strictEqual(extracted.data.discrepancy_type, 'damaged_goods');
  assert.strictEqual(extracted.data.status, 'Discrepancy');

  const response = generateAssistantResponse(extracted.data, 'en-IN', extracted.clarifications);
  assert.ok(response.includes('250'));
  assert.ok(response.includes('5'));
  assert.ok(response.includes('damaged'));
});

test('Hindi prompt scenario produces natural Hindi-led response', () => {
  const text = 'आज 500 चावल के बैग आने थे, लेकिन सिर्फ 480 मिले। 20 बैग कम हैं। इसकी रिपोर्ट बनाओ।';
  const detected = detectDominantLanguage(text, 'auto');
  assert.strictEqual(detected, 'hi-IN');

  const extracted = extractShipmentRecord(text, detected);
  assert.strictEqual(extracted.data.expected_quantity, 500);
  assert.strictEqual(extracted.data.received_quantity, 480);
  assert.strictEqual(extracted.data.missing_quantity, 20);
  assert.strictEqual(extracted.data.discrepancy_type, 'short_shipment');

  const response = generateAssistantResponse(extracted.data, detected, extracted.clarifications);
  assert.ok(response.includes('500'));
  assert.ok(response.includes('480'));
  assert.ok(response.includes('20'));
  assert.ok(response.includes('आने थे'));
  assert.ok(response.includes('कम हैं') || response.includes('कम'));
});

test('English damaged goods scenario produces natural English response', () => {
  const text = 'We expected 250 cartons of Basmati rice, received 245, and 5 cartons were damaged.';
  const detected = detectDominantLanguage(text, 'en-IN');
  assert.strictEqual(detected, 'en-IN');

  const extracted = extractShipmentRecord(text, detected);
  assert.strictEqual(extracted.data.expected_quantity, 250);
  assert.strictEqual(extracted.data.received_quantity, 245);
  assert.strictEqual(extracted.data.damaged_quantity, 5);
  assert.strictEqual(extracted.data.discrepancy_type, 'damaged_goods');

  const response = generateAssistantResponse(extracted.data, detected, extracted.clarifications);
  assert.ok(response.includes('245'));
  assert.ok(response.includes('5'));
  assert.ok(response.includes('damaged'));
});

test('Clarification is asked when invoice expected quantity is missing', () => {
  const text = '500 cartons received.';
  const extracted = extractShipmentRecord(text, 'en-IN');
  assert.strictEqual(extracted.data.received_quantity, 500);
  assert.strictEqual(extracted.data.expected_quantity, 0); // Not invented!

  const response = generateAssistantResponse(extracted.data, 'en-IN', extracted.clarifications);
  assert.ok(response.includes('500'));
  assert.ok(response.includes('How many') || response.includes('expected'));

  // Telugu clarification
  const teResponse = generateAssistantResponse(extracted.data, 'te-IN', extracted.clarifications);
  assert.ok(teResponse.includes('500'));
  assert.ok(teResponse.includes('ఎన్ని') || teResponse.includes('రావాల్సి'));

  // Hindi clarification
  const hiResponse = generateAssistantResponse(extracted.data, 'hi-IN', extracted.clarifications);
  assert.ok(hiResponse.includes('500'));
  assert.ok(hiResponse.includes('कितने') || hiResponse.includes('आने थे'));
});

test('Save confirmation message is localized in speaker language', () => {
  const teMsg = getSaveConfirmationMessage('REC-2026-0001', 'te-IN');
  assert.ok(teMsg.includes('REC-2026-0001'));
  assert.ok(teMsg.includes('విజయవంతంగా') || teMsg.includes('సేవ్'));

  const hiMsg = getSaveConfirmationMessage('REC-2026-0001', 'hi-IN');
  assert.ok(hiMsg.includes('REC-2026-0001'));
  assert.ok(hiMsg.includes('सफलतापूर्वक') || hiMsg.includes('कन्फर्म'));

  const enMsg = getSaveConfirmationMessage('REC-2026-0001', 'en-IN');
  assert.ok(enMsg.includes('REC-2026-0001'));
  assert.ok(enMsg.includes('confirmed and saved'));
});
