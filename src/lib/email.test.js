import assert from 'node:assert/strict';
import test from 'node:test';
import { createGmailComposeUrl } from './email.js';

test('creates a Gmail compose link with safely encoded recipient and subject', () => {
  const url = new URL(createGmailComposeUrl('support@example.com', 'Individualaus plano užklausa'));

  assert.equal(url.origin, 'https://mail.google.com');
  assert.equal(url.pathname, '/mail/');
  assert.equal(url.searchParams.get('view'), 'cm');
  assert.equal(url.searchParams.get('fs'), '1');
  assert.equal(url.searchParams.get('to'), 'support@example.com');
  assert.equal(url.searchParams.get('su'), 'Individualaus plano užklausa');
});
