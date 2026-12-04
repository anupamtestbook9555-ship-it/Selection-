/**
 * Payload-First Security Test Specification (Dirty Dozen Verification)
 * Evaluates all 12 adversarial payloads against firestore.rules invariants.
 */

export interface SecurityTestCase {
  id: number;
  name: string;
  collectionPath: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  expected: 'PERMISSION_DENIED';
  payloadSummary: string;
}

export const DIRTY_DOZEN_CASES: SecurityTestCase[] = [
  {
    id: 1,
    name: 'Cross-User Profile Read',
    collectionPath: '/users/userA',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
    payloadSummary: 'Caller auth.uid = userB reading /users/userA',
  },
  {
    id: 2,
    name: 'Unverified Email Write',
    collectionPath: '/users/userA',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payloadSummary: 'auth.token.email_verified = false creating profile',
  },
  {
    id: 3,
    name: 'Shadow Field Injection on Profile',
    collectionPath: '/users/userA',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payloadSummary: 'Extra field { isAdmin: true } blocked by keys().hasOnly()',
  },
  {
    id: 4,
    name: 'UID Spoofing in Subcollection',
    collectionPath: '/users/userA/habits/h1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payloadSummary: 'Document uid = "userB" mismatches auth.uid = "userA"',
  },
  {
    id: 5,
    name: 'Orphaned Subcollection Write',
    collectionPath: '/users/userA/habits/h1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payloadSummary: 'Parent /users/userA missing on Master Gate exists/existsAfter',
  },
  {
    id: 6,
    name: 'Path ID Poisoning',
    collectionPath: '/users/userA/habits/invalid$$id_over_128_chars',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payloadSummary: 'isValidId() rejects non-alphanumeric or >128 char doc IDs',
  },
  {
    id: 7,
    name: 'Ledger Tampering (Update)',
    collectionPath: '/users/userA/scLedger/tx1',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payloadSummary: 'scLedger allow update: if false',
  },
  {
    id: 8,
    name: 'Non-Owner Ledger Deletion',
    collectionPath: '/users/userA/scLedger/tx1',
    operation: 'delete',
    expected: 'PERMISSION_DENIED',
    payloadSummary: 'Caller auth.uid = userB blocked from deleting /users/userA/scLedger/tx1',
  },
  {
    id: 9,
    name: 'Terminal Pass Re-Activation',
    collectionPath: '/users/userA/shopPasses/p1',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payloadSummary: 'existing().status == "CONSUMED" locked against further updates',
  },
  {
    id: 10,
    name: 'Client Timestamp Forgery',
    collectionPath: '/users/userA/tests/t1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payloadSummary: 'takenAt != request.time rejected',
  },
  {
    id: 11,
    name: 'Oversized Payload / Denial of Wallet',
    collectionPath: '/users/userA/vocab/v1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payloadSummary: 'mnemonic > 300 chars rejected by strict size bounds',
  },
  {
    id: 12,
    name: 'Blanket List Query Scraping',
    collectionPath: '/users/userA/habits',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
    payloadSummary: 'list checks isOwner(userId) && resource.data.uid == request.auth.uid',
  },
];
