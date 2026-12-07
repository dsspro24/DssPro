import { SUBSCRIPTION_PLANS } from './subscriptionPricing.js';

export const ROI_DEFAULTS = Object.freeze({
  employees: 20,
  annualTurnoverPercent: 20,
  documentsPerEmployee: 10,
  hourlyRate: 12,
  paperMinutes: 20,
  dssProMinutes: 1,
});

const MAX_EMPLOYEES = SUBSCRIPTION_PLANS[SUBSCRIPTION_PLANS.length - 1].employee_limit;

export function getRoiPlan(employeeCount) {
  if (!Number.isInteger(employeeCount) || employeeCount < 1 || employeeCount > MAX_EMPLOYEES) {
    throw new RangeError(`Darbuotojų skaičius turi būti nuo 1 iki ${MAX_EMPLOYEES}.`);
  }
  const plan = SUBSCRIPTION_PLANS.find((tier) => employeeCount <= tier.employee_limit);
  if (!plan) throw new RangeError('Darbuotojų skaičiui nerastas DSS Pro planas.');
  return { code: plan.code, name: plan.name, monthlyPrice: plan.amount_cents / 100 };
}

export function calculateRoi(inputs) {
  const activeEmployeeEquivalent = inputs.employees * (1 + inputs.annualTurnoverPercent / 100);
  const annualDocuments = activeEmployeeEquivalent * inputs.documentsPerEmployee;
  const savedMinutes = annualDocuments * (inputs.paperMinutes - inputs.dssProMinutes);
  const savedHours = savedMinutes / 60;
  const laborValue = savedHours * inputs.hourlyRate;
  const plan = getRoiPlan(inputs.employees);
  const annualSubscriptionCost = plan.monthlyPrice * 12;
  const netAnnualValue = laborValue - annualSubscriptionCost;

  return {
    activeEmployeeEquivalent,
    annualDocuments,
    savedMinutes,
    savedHours,
    laborValue,
    plan,
    annualSubscriptionCost,
    netAnnualValue,
    roiPercent: (netAnnualValue / annualSubscriptionCost) * 100,
  };
}
