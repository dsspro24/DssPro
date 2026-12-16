import assert from 'node:assert/strict';
import test from 'node:test';
import { canResendEmployeeInvite } from './employeeInvitationStatus.js';

const sevenDaysInMilliseconds = 7 * 24 * 60 * 60 * 1000;
const now = Date.parse('2026-12-16T10:00:00.000Z');

test('invite resend is hidden until more than seven days after an unaccepted invitation', () => {
  const employee = { status: 'Pakviestas', invitedAt: new Date(now - sevenDaysInMilliseconds).toISOString() };
  assert.equal(canResendEmployeeInvite(employee, false, now), false);
  employee.invitedAt = new Date(now - sevenDaysInMilliseconds - 1).toISOString();
  assert.equal(canResendEmployeeInvite(employee, false, now), true);
});

test('invite resend is hidden when the employee has logged in or invitation date is unknown', () => {
  const employee = { status: 'Pakviestas', invitedAt: '2026-12-01T10:00:00.000Z' };
  assert.equal(canResendEmployeeInvite(employee, true, now), false);
  assert.equal(canResendEmployeeInvite({ status: 'Pakviestas' }, false, now), false);
  assert.equal(canResendEmployeeInvite({ ...employee, status: 'Aktyvus' }, false, now), false);
});
