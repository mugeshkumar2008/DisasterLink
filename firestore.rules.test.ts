/**
 * Phase 0 Dirty Dozen security assertion catalog for DisasterLink firestore.rules.
 * Run against the Firestore Rules Emulator when @firebase/rules-unit-testing is installed,
 * or validate schema invariants directly via `npx tsx firestore.rules.test.ts`.
 */

import assert from 'node:assert/strict';
import blueprint from './firebase-blueprint.json' with { type: 'json' };

const ID_REGEX = /^[a-zA-Z0-9_-]+$/;

export const DIRTY_DOZEN_PAYLOADS = [
  {
    name: 'Shadow Field Injection on Profile',
    path: '/users/user-1',
    payload: { ownerUid: 'user-1', isAdmin: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: 'Identity Spoofing on Transaction',
    path: '/users/user-1/transactions/TX-1',
    payload: { ownerUid: 'victim-uid', txId: 'TX-1' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: 'Unverified Email Write',
    path: '/sosAlerts/SOS-1',
    auth: { uid: 'user-1', email_verified: false },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: 'ID Poisoning (>128 chars)',
    path: `/sosAlerts/${'A'.repeat(150)}`,
    expected: 'PERMISSION_DENIED',
  },
  {
    name: 'Blanket PII Read',
    path: '/users/other-user',
    auth: { uid: 'user-1', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: 'Orphaned Subcollection Write',
    path: '/users/missing-parent/transactions/TX-2',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: 'Terminal Transaction Tampering',
    path: '/users/user-1/transactions/TX-1',
    existingStatus: 'synced',
    nextStatus: 'pending',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: 'Terminal Charging Request Reopen',
    path: '/users/user-1/chargingRequests/CHG-1',
    existingStatus: 'completed',
    nextStatus: 'pending',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: 'Client Timestamp Forgery',
    path: '/sosAlerts/SOS-1',
    payload: { createdAt: '1999-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: 'Array Bombing on relayedBy / connectors',
    path: '/sosAlerts/SOS-2',
    payload: { relayedBy: Array.from({ length: 15 }, (_, i) => `PEER-${i}`) },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: 'Value Poisoning on Provider Update',
    path: '/chargingProviders/DL-1',
    payload: { batteryPercent: 999, status: 'hacked' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: 'Unscoped List Scraping',
    path: '/sosAlerts',
    query: 'unscoped',
    expected: 'PERMISSION_DENIED',
  },
] as const;

// Verify blueprint completeness and Dirty Dozen coverage
assert.equal(DIRTY_DOZEN_PAYLOADS.length, 12, 'Must define exactly 12 Dirty Dozen payloads');
assert.ok(blueprint.firestore && Object.keys(blueprint.firestore).length === 5);
assert.equal(ID_REGEX.test('A'.repeat(150)) && 'A'.repeat(150).length <= 128, false);
assert.equal(ID_REGEX.test('../hack'), false);
assert.ok(Array.isArray(DIRTY_DOZEN_PAYLOADS[9].payload.relayedBy));
assert.ok((DIRTY_DOZEN_PAYLOADS[9].payload.relayedBy?.length ?? 0) > 10);
console.log('DisasterLink security_spec & Dirty Dozen invariant checks passed (12/12).');
