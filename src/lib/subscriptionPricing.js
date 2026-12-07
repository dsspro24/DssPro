// Keep these offline prices aligned with the Supabase subscription_plans table.
export const SUBSCRIPTION_PLANS = Object.freeze([
  Object.freeze({ code: 'up_to_20', name: 'Iki 20 darbuotojų', amount_cents: 2999, employee_limit: 20 }),
  Object.freeze({ code: 'up_to_50', name: 'Iki 50 darbuotojų', amount_cents: 4999, employee_limit: 50 }),
  Object.freeze({ code: 'up_to_75', name: 'Iki 75 darbuotojų', amount_cents: 5999, employee_limit: 75 }),
  Object.freeze({ code: 'up_to_200', name: 'Iki 200 darbuotojų', amount_cents: 12999, employee_limit: 200 }),
]);

export function getRequestedSubscriptionPlanCode(search) {
  const requestedCode = new URLSearchParams(search).get('plan');
  return SUBSCRIPTION_PLANS.some((plan) => plan.code === requestedCode)
    ? requestedCode
    : SUBSCRIPTION_PLANS[0].code;
}
