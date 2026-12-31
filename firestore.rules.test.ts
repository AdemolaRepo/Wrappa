import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  BLUEPRINT_LIMITS,
  buildFirestoreFeedbackPayload,
  buildFirestoreUserPayload,
  buildFirestoreWrapPayload,
  isValidFirestoreId,
} from './src/lib/firebaseSanitize';
import { DEMO_RECAP } from './src/lib/demoData';

const rulesPath = path.resolve(process.cwd(), 'firestore.rules');
const blueprintPath = path.resolve(process.cwd(), 'firebase-blueprint.json');
const rulesText = fs.readFileSync(rulesPath, 'utf8');
const blueprint = JSON.parse(fs.readFileSync(blueprintPath, 'utf8'));

test('firestore.rules enforces global default-deny, verified users, strict keys, and owner-scoped list queries', () => {
  assert.match(rulesText, /rules_version\s*=\s*'2'/);
  assert.match(rulesText, /match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;/);
  assert.match(rulesText, /request\.auth\.token\.email_verified == true/);
  assert.match(rulesText, /match \/users\/\{userId\}[\s\S]*allow list: if false;/);
  assert.match(
    rulesText,
    /match \/wraps\/\{wrapId\}[\s\S]*allow list: if isSignedIn\(\) && existing\(\)\.ownerId == request\.auth\.uid;/,
  );
  assert.match(
    rulesText,
    /match \/feedback\/\{feedbackId\}[\s\S]*allow update, delete: if false;/,
  );
  assert.match(rulesText, /incoming\(\)\.createdAt == request\.time/);
  assert.match(rulesText, /incoming\(\)\.updatedAt == request\.time/);
  assert.match(rulesText, /isValidSlidesList\(data\.slides\)/);

  // Every collection declared in firebase-blueprint.json has an explicit match block
  for (const collectionPath of Object.keys(blueprint.firestore)) {
    assert.ok(
      rulesText.includes(`match ${collectionPath}`),
      `Missing match block in firestore.rules for ${collectionPath}`,
    );
  }
});

test('Dirty Dozen payload checks: ID poisoning, base64 stripping, bounds clamping, and validation synchronicity', () => {
  // ID Poisoning guard
  assert.equal(isValidFirestoreId('wrap-1729000-ab12'), true);
  assert.equal(isValidFirestoreId('../admin/root'), false);
  assert.equal(isValidFirestoreId('a'.repeat(129)), false);
  assert.equal(isValidFirestoreId('bad id with spaces'), false);

  // Strips base64 image_url blobs so Firestore docs never exceed 1MB / violate hasOnly
  const recapWithBase64 = {
    ...DEMO_RECAP,
    slides: DEMO_RECAP.slides.map((s, idx) =>
      idx === 3
        ? {
            ...s,
            image_url: 'data:image/png;base64,' + 'A'.repeat(20_000),
            image_caption: 'SHOT_V1',
          }
        : s,
    ),
    standout_post: 'X'.repeat(5500),
  };

  const payload = buildFirestoreWrapPayload({
    id: 'wrap-2026-test1',
    ownerId: 'uid_alice_123',
    recap: recapWithBase64,
    sourcesLabel: 'DOCS + WHATSAPP + SLACK',
    outputFormat: 'slides',
  });

  assert.equal(payload.slides.length, 6);
  assert.equal('image_url' in payload.slides[3], false);
  assert.equal(payload.slides[3].image_caption, 'SHOT_V1');
  assert.equal(payload.standout_post.length, BLUEPRINT_LIMITS.STANDOUT_POST_MAX);

  // Rejects poisoned IDs
  assert.throws(() =>
    buildFirestoreWrapPayload({
      id: '../../etc/passwd',
      ownerId: 'uid_alice_123',
      recap: DEMO_RECAP,
      sourcesLabel: 'DOCS',
      outputFormat: 'slides',
    }),
  );

  // User profile payload strips non-http photoURL and enforces valid email
  const userPayload = buildFirestoreUserPayload({
    uid: 'uid_alice_123',
    displayName: 'Alice Builder',
    email: 'alice@example.com',
    photoURL: 'javascript:alert(1)',
  });
  assert.equal('photoURL' in userPayload, false);

  // Feedback payload enforces 1..5 integer rating and 1000-char comment cap
  const fb = buildFirestoreFeedbackPayload({
    ownerId: 'uid_alice_123',
    rating: 5,
    comment: 'Great! '.repeat(300),
    scopeLabel: 'PROJECT WRAP',
  });
  assert.equal(fb.comment.length <= BLUEPRINT_LIMITS.FEEDBACK_COMMENT_MAX, true);
  assert.throws(() =>
    buildFirestoreFeedbackPayload({
      ownerId: 'uid_alice_123',
      rating: 99,
      comment: 'invalid',
      scopeLabel: 'STUDIO',
    }),
  );
});
