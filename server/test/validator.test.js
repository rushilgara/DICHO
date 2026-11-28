import test from 'node:test';
import assert from 'node:assert';
import { validateRecordInput } from '../src/validator.js';

test('validateRecordInput rejects missing product name', () => {
  const res = validateRecordInput({
    product_name: '',
    expected_quantity: 100,
    received_quantity: 100
  });
  assert.strictEqual(res.valid, false);
  assert.ok(res.errors.includes('Product name is required'));
});

test('validateRecordInput rejects negative quantities', () => {
  const res = validateRecordInput({
    product_name: 'Waffle T-Shirts',
    expected_quantity: -50,
    received_quantity: 100
  });
  assert.strictEqual(res.valid, false);
  assert.ok(res.errors.some(e => e.includes('non-negative')));
});

test('validateRecordInput computes missing quantity and discrepancy', () => {
  const res = validateRecordInput({
    product_name: 'Waffle T-Shirts',
    expected_quantity: 600,
    received_quantity: 500,
    damaged_quantity: 0
  });
  assert.strictEqual(res.valid, true);
  assert.strictEqual(res.data.missing_quantity, 100);
  assert.strictEqual(res.data.discrepancy_type, 'short_shipment');
  assert.strictEqual(res.data.status, 'Discrepancy');
});

test('validateRecordInput marks excess shipment correctly', () => {
  const res = validateRecordInput({
    product_name: 'Waffle T-Shirts',
    expected_quantity: 500,
    received_quantity: 520,
    damaged_quantity: 0
  });
  assert.strictEqual(res.valid, true);
  assert.strictEqual(res.data.missing_quantity, 0);
  assert.strictEqual(res.data.discrepancy_type, 'excess_shipment');
  assert.strictEqual(res.data.status, 'Discrepancy');
});
