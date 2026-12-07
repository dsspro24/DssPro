import assert from 'node:assert/strict';
import test from 'node:test';
import { calculateRoi, getRoiPlan, ROI_DEFAULTS } from './roiCalculator.js';
import { getRequestedSubscriptionPlanCode, SUBSCRIPTION_PLANS } from './subscriptionPricing.js';

test('ROI plans switch at the configured employee limits', () => {
  SUBSCRIPTION_PLANS.forEach((plan, index) => {
    assert.equal(getRoiPlan(plan.employee_limit).monthlyPrice, plan.amount_cents / 100);
    if (index > 0) {
      assert.equal(getRoiPlan(SUBSCRIPTION_PLANS[index - 1].employee_limit + 1).monthlyPrice, plan.amount_cents / 100);
    }
  });
  assert.throws(() => getRoiPlan(SUBSCRIPTION_PLANS[SUBSCRIPTION_PLANS.length - 1].employee_limit + 1), RangeError);
});

test('requested plan query selects a valid plan and rejects unknown codes', () => {
  assert.equal(getRequestedSubscriptionPlanCode('?plan=up_to_50'), 'up_to_50');
  assert.equal(getRequestedSubscriptionPlanCode('?plan=unknown'), 'up_to_20');
  assert.equal(getRequestedSubscriptionPlanCode(''), 'up_to_20');
});

test('default assumptions calculate annual time, labor value, subscription, and ROI', () => {
  const result = calculateRoi(ROI_DEFAULTS);

  assert.equal(ROI_DEFAULTS.employees, 20);
  assert.equal(ROI_DEFAULTS.annualTurnoverPercent, 20);
  assert.equal(ROI_DEFAULTS.documentsPerEmployee, 10);
  assert.equal(ROI_DEFAULTS.hourlyRate, 12);
  assert.equal(ROI_DEFAULTS.paperMinutes, 20);
  assert.equal(ROI_DEFAULTS.dssProMinutes, 1);
  assert.equal(result.annualDocuments, 240);
  assert.equal(result.savedMinutes, 4560);
  assert.equal(result.savedHours, 76);
  assert.equal(result.laborValue, 912);
  assert.equal(result.annualSubscriptionCost, 359.88);
  assert.ok(Math.abs(result.netAnnualValue - 552.12) < 1e-10);
  assert.ok(Math.abs(result.roiPercent - (552.12 / 359.88) * 100) < 1e-10);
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
