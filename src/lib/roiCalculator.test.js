import assert from 'node:assert/strict';
import test from 'node:test';
import { calculateRoi, getRoiPlan, ROI_DEFAULTS } from './roiCalculator.js';

test('ROI plans switch at the configured employee limits', () => {
  assert.equal(getRoiPlan(20).monthlyPrice, 29.99);
  assert.equal(getRoiPlan(21).monthlyPrice, 49.99);
  assert.equal(getRoiPlan(50).monthlyPrice, 49.99);
  assert.equal(getRoiPlan(51).monthlyPrice, 59.99);
  assert.equal(getRoiPlan(75).monthlyPrice, 59.99);
  assert.equal(getRoiPlan(76).monthlyPrice, 129.99);
  assert.equal(getRoiPlan(200).monthlyPrice, 129.99);
  assert.throws(() => getRoiPlan(201), RangeError);
});

test('default assumptions calculate annual time, labor value, subscription, and ROI', () => {
  const result = calculateRoi(ROI_DEFAULTS);

  assert.equal(result.annualDocuments, 216);
  assert.equal(result.savedMinutes, 2808);
  assert.equal(result.savedHours, 46.8);
  assert.equal(result.laborValue, 842.4);
  assert.equal(result.annualSubscriptionCost, 599.88);
  assert.ok(Math.abs(result.netAnnualValue - 242.52) < 1e-10);
  assert.ok(Math.abs(result.roiPercent - (242.52 / 599.88) * 100) < 1e-10);
});

test('ROI reflects negative time savings when digital processing takes longer', () => {
  const result = calculateRoi({
    ...ROI_DEFAULTS,
    paperMinutes: 2,
    dssProMinutes: 15,
  });

  assert.ok(result.savedHours < 0);
  assert.ok(result.netAnnualValue < 0);
  assert.ok(result.roiPercent < 0);
});
