export const ROI_DEFAULTS = Object.freeze({
  employees: 45,
  annualTurnoverPercent: 20,
  documentsPerEmployee: 4,
  hourlyRate: 18,
  paperMinutes: 15,
  dssProMinutes: 2,
});

const PLAN_TIERS = [
  { maxEmployees: 20, name: 'Iki 20 darbuotojų', monthlyPrice: 29.99 },
  { maxEmployees: 50, name: 'Iki 50 darbuotojų', monthlyPrice: 49.99 },
  { maxEmployees: 75, name: 'Iki 75 darbuotojų', monthlyPrice: 59.99 },
  { maxEmployees: 200, name: 'Iki 200 darbuotojų', monthlyPrice: 129.99 },
];

export function getRoiPlan(employeeCount) {
  if (!Number.isInteger(employeeCount) || employeeCount < 1 || employeeCount > 200) {
    throw new RangeError('Darbuotojų skaičius turi būti nuo 1 iki 200.');
  }
  return PLAN_TIERS.find((plan) => employeeCount <= plan.maxEmployees);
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
