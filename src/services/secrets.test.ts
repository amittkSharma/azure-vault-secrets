import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parse } from 'dotenv';
import { readSecretMapping } from './vaultSecrets';
import { encodeValue, mergeEnv } from './writeSecrets';

const tricky = {
  PLAIN: 'abc123',
  HASH: 'pa#ss=word',
  SINGLE_QUOTE: "it's",
  BOTH_QUOTES: `it's "x"`,
  PEM: '-----BEGIN KEY-----\nMIIB\r\nAAAA\n-----END KEY-----',
  SPACES: '  padded  ',
  EMPTY: '',
};

test('FIX-4: every value round-trips through dotenv', () => {
  assert.deepEqual(parse(mergeEnv('', tricky)), tricky);
});

test('FIX-4: refuses values it cannot encode instead of corrupting .env', () => {
  assert.throws(() => encodeValue('K', `a'\n"b`), /can't be written/);
});

test('FIX-3: re-running is idempotent, updates in place, keeps user lines, drops old duplicates', () => {
  const existing = '# mine\nLOCAL=1\nDB=old\nexport API=old\nDB=older-duplicate\n';
  const once = mergeEnv(existing, { DB: 'new', API: 'k', NEW: 'n' });
  assert.equal(once, "# mine\nLOCAL=1\nDB='new'\nAPI='k'\nNEW='n'\n");
  assert.equal(mergeEnv(once, { DB: 'new', API: 'k', NEW: 'n' }), once);
});

test('FIX-7: validates the YAML mapping', () => {
  assert.deepEqual(
    readSecretMapping('serviceConfig:\n  DB: db-pass\n', 'serviceConfig', 'v.yaml'),
    {
      DB: 'db-pass',
    },
  );
  assert.throws(
    () => readSecretMapping('other: {}\n', 'serviceConfig', 'v.yaml'),
    /no "serviceConfig"/,
  );
  assert.throws(() => readSecretMapping('serviceConfig: {}\n', 'serviceConfig', 'v.yaml'), /empty/);
  assert.throws(() => readSecretMapping('a: [', 'serviceConfig', 'v.yaml'), /not valid YAML/);
});

test('FIX-2: shell metacharacters in names are rejected before reaching az', () => {
  assert.throws(
    () => readSecretMapping("serviceConfig:\n  DB: 'x\"; rm -rf ~'\n", 'serviceConfig', 'v.yaml'),
    /not a valid Key Vault secret name/,
  );
  assert.throws(
    () => readSecretMapping('serviceConfig:\n  1BAD: x\n', 'serviceConfig', 'v.yaml'),
    /environment variable/,
  );
});
