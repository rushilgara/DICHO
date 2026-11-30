import test from 'node:test';
import assert from 'node:assert';
import app from '../src/server.js';
import db from '../src/db.js';

let server;
let baseUrl;

test.before(async () => {
  await new Promise((resolve) => {
    server = app.listen(0, () => {
      const port = server.address().port;
      baseUrl = `http://127.0.0.1:${port}/api`;
      resolve();
    });
  });
});

test.after(async () => {
  await new Promise((resolve) => server.close(resolve));
});

test('GET /api/health returns ok and voice engine info', async () => {
  const res = await fetch(`${baseUrl}/health`);
  assert.strictEqual(res.status, 200);
  const data = await res.json();
  assert.strictEqual(data.status, 'ok');
  assert.ok(data.voice_engine);
});

test('GET /api/voice/status returns voice provider capabilities', async () => {
  const res = await fetch(`${baseUrl}/voice/status`);
  assert.strictEqual(res.status, 200);
  const data = await res.json();
  assert.ok(data.provider);
  assert.ok(data.stt_model);
  assert.ok(data.tts_model);
  assert.ok(Array.isArray(data.supported_languages));
});

test('POST /api/extract extracts shipment details and returns localized response', async () => {
  const res = await fetch(`${baseUrl}/extract`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      transcript: 'Today we received a shipment of 600 waffle T-shirts. We physically counted only 500 pieces. 100 pieces are missing.',
      audio_language: 'en-IN'
    })
  });
  assert.strictEqual(res.status, 200);
  const data = await res.json();
  assert.strictEqual(data.success, true);
  assert.strictEqual(data.data.expected_quantity, 600);
  assert.strictEqual(data.data.received_quantity, 500);
  assert.strictEqual(data.data.missing_quantity, 100);
  assert.ok(data.assistant_response);
  assert.ok(data.assistant_response.includes('600'));
});

test('POST /api/voice/transcribe validates audio file upload', async () => {
  const res = await fetch(`${baseUrl}/voice/transcribe`, {
    method: 'POST'
  });
  assert.strictEqual(res.status, 400);
  const data = await res.json();
  assert.ok(data.error);
});

test('POST /api/voice/speak validates text input', async () => {
  const res = await fetch(`${baseUrl}/voice/speak`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text: '' })
  });
  assert.strictEqual(res.status, 400);
});

test('POST /api/records creates a persistent record with discrepancy review', async () => {
  const payload = {
    consignment_id: 'CN-TEST-99',
    product_name: 'Industrial Safety Helmets',
    supplier_name: 'Karam Solutions',
    expected_quantity: 100,
    received_quantity: 80,
    damaged_quantity: 5,
    notes: '20 units short or damaged',
    audio_language: 'en-IN'
  };

  const res = await fetch(`${baseUrl}/records`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });

  assert.strictEqual(res.status, 201);
  const record = await res.json();
  assert.ok(record.id);
  assert.strictEqual(record.missing_quantity, 15);
  assert.strictEqual(record.status, 'Discrepancy');
  assert.ok(record.confirmation_message);

  // Verify single retrieve
  const getRes = await fetch(`${baseUrl}/records/${record.id}`);
  assert.strictEqual(getRes.status, 200);
  const single = await getRes.json();
  assert.strictEqual(single.record.product_name, 'Industrial Safety Helmets');

  // Review discrepancy
  const revRes = await fetch(`${baseUrl}/discrepancies/${record.id}/review`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      review_status: 'Resolved',
      review_notes: 'Supplier agreed to credit note #CR-1209',
      reviewer_name: 'Lead Inspector'
    })
  });
  assert.strictEqual(revRes.status, 200);

  // Test CSV export
  const csvRes = await fetch(`${baseUrl}/reports/export/csv`);
  assert.strictEqual(csvRes.status, 200);
  const csvCt = csvRes.headers.get('content-type') || '';
  assert.ok(csvCt.includes('text/csv'));

  // Test Excel export
  const xlsxRes = await fetch(`${baseUrl}/reports/export/excel`);
  assert.strictEqual(xlsxRes.status, 200);
  const xlsxCt = xlsxRes.headers.get('content-type') || '';
  assert.ok(xlsxCt.includes('spreadsheetml') || xlsxCt.includes('octet-stream'));

  // Delete test record
  const delRes = await fetch(`${baseUrl}/records/${record.id}`, { method: 'DELETE' });
  assert.strictEqual(delRes.status, 200);
});

test('Clean workspace lifecycle: reset clears records and activity, seed populates both', async () => {
  // 1. Reset database
  const resetRes = await fetch(`${baseUrl}/reset`, { method: 'POST' });
  assert.strictEqual(resetRes.status, 200);

  // 2. Verify 0 records
  const recRes = await fetch(`${baseUrl}/records`);
  const recData = await recRes.json();
  assert.strictEqual(recData.pagination.total, 0);
  assert.deepStrictEqual(recData.records, []);

  // 3. Verify 0 activity logs (clean workspace)
  const actRes = await fetch(`${baseUrl}/activity`);
  const actData = await actRes.json();
  assert.deepStrictEqual(actData, []);

  // 4. Seed sample data
  const seedRes = await fetch(`${baseUrl}/seed`, { method: 'POST' });
  assert.strictEqual(seedRes.status, 200);

  // 5. Verify records and activity are populated
  const seededRec = await fetch(`${baseUrl}/records`);
  const seededRecData = await seededRec.json();
  assert.ok(seededRecData.pagination.total >= 5);

  const seededAct = await fetch(`${baseUrl}/activity`);
  const seededActData = await seededAct.json();
  assert.ok(seededActData.length > 0);

  // 6. Reset again to leave clean state
  await fetch(`${baseUrl}/reset`, { method: 'POST' });
});

test('POST /api/voice/transcribe rejects tiny/aborted audio payloads cleanly', async () => {
  const formData = new FormData();
  const tinyBlob = new Blob([new Uint8Array([0x1a, 0x45, 0xdf, 0xa3])], { type: 'audio/webm' });
  formData.append('audio', tinyBlob, 'aborted.webm');
  formData.append('language', 'auto');

  const res = await fetch(`${baseUrl}/voice/transcribe`, {
    method: 'POST',
    body: formData
  });
  assert.strictEqual(res.status, 400);
  const body = await res.json();
  assert.ok(body.error);
});

test('PUT /api/records/:id recomputes discrepancy and status when quantities are fixed', async () => {
  const createRes = await fetch(`${baseUrl}/records`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      product_name: 'Audit Test Helmets',
      expected_quantity: 100,
      received_quantity: 80
    })
  });
  assert.strictEqual(createRes.status, 201);
  const created = await createRes.json();
  assert.strictEqual(created.missing_quantity, 20);
  assert.strictEqual(created.status, 'Discrepancy');

  const updateRes = await fetch(`${baseUrl}/records/${created.id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ received_quantity: 100 })
  });
  assert.strictEqual(updateRes.status, 200);
  const updated = await updateRes.json();
  assert.strictEqual(updated.missing_quantity, 0);
  assert.strictEqual(updated.discrepancy_type, 'none');
  assert.strictEqual(updated.status, 'Complete');

  await fetch(`${baseUrl}/records/${created.id}`, { method: 'DELETE' });
});

test('PUT /api/settings updates warehouse settings and empty exports succeed', async () => {
  const getRes = await fetch(`${baseUrl}/settings`);
  assert.strictEqual(getRes.status, 200);
  const orig = await getRes.json();

  const putRes = await fetch(`${baseUrl}/settings`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...orig, warehouse_name: 'Audit Test Hub, WH-99' })
  });
  assert.strictEqual(putRes.status, 200);
  const updated = await putRes.json();
  assert.strictEqual(updated.warehouse_name, 'Audit Test Hub, WH-99');

  // Restore original warehouse name
  await fetch(`${baseUrl}/settings`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(orig)
  });

  // Empty export check
  await fetch(`${baseUrl}/reset`, { method: 'POST' });
  const csvEmpty = await fetch(`${baseUrl}/reports/export/csv`);
  assert.strictEqual(csvEmpty.status, 200);
  const csvText = await csvEmpty.text();
  assert.ok(csvText.includes('Record Number'));

  const xlsxEmpty = await fetch(`${baseUrl}/reports/export/excel`);
  assert.strictEqual(xlsxEmpty.status, 200);
});
