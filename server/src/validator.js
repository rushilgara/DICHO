/**
 * DICHO Validation and Calculation Rules
 */

export function validateRecordInput(data) {
  const errors = [];

  if (!data.product_name || typeof data.product_name !== 'string' || !data.product_name.trim()) {
    errors.push('Product name is required');
  }

  const expected = parseInt(data.expected_quantity, 10);
  const received = parseInt(data.received_quantity, 10);
  const damaged = parseInt(data.damaged_quantity || 0, 10);

  if (isNaN(expected) || expected < 0) {
    errors.push('Expected quantity must be a non-negative number');
  }

  if (isNaN(received) || received < 0) {
    errors.push('Received quantity must be a non-negative number');
  }

  if (isNaN(damaged) || damaged < 0) {
    errors.push('Damaged quantity must be a non-negative number');
  }

  if (errors.length > 0) {
    return { valid: false, errors };
  }

  // Calculate missing quantity deterministically
  let missing = 0;
  let discrepancy_type = 'none';
  let defaultStatus = 'Complete';

  if (expected >= received + damaged) {
    missing = expected - received - damaged;
  } else {
    missing = 0;
  }

  if (missing > 0 && damaged > 0) {
    discrepancy_type = 'short_and_damaged';
    defaultStatus = 'Discrepancy';
  } else if (missing > 0) {
    discrepancy_type = 'short_shipment';
    defaultStatus = 'Discrepancy';
  } else if (damaged > 0) {
    discrepancy_type = 'damaged_goods';
    defaultStatus = 'Discrepancy';
  } else if (received > expected) {
    discrepancy_type = 'excess_shipment';
    defaultStatus = 'Discrepancy';
  }

  const status = data.status || defaultStatus;

  return {
    valid: true,
    data: {
      ...data,
      expected_quantity: expected,
      received_quantity: received,
      damaged_quantity: damaged,
      missing_quantity: missing,
      discrepancy_type: data.discrepancy_type || discrepancy_type,
      status: ['Complete', 'Discrepancy', 'Pending Review'].includes(status) ? status : defaultStatus
    }
  };
}
