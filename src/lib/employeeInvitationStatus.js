const sevenDaysInMilliseconds = 7 * 24 * 60 * 60 * 1000;

export function canResendEmployeeInvite(employee, hasLoggedIn, now = Date.now()) {
  if (employee?.status !== 'Pakviestas' || hasLoggedIn !== false) return false;
  const invitedAt = Date.parse(String(employee.invitedAt ?? ''));
  return Number.isFinite(invitedAt) && now - invitedAt > sevenDaysInMilliseconds;
}
