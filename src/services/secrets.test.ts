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

const read = (yaml: string, objectName = 'serviceConfig') =>
  readSecretMapping(yaml, objectName, 'v.yaml');

test('YAML: accepted shapes', () => {
  // Other top-level keys (e.g. Helm `app:`) are ignored; comments, quotes and lowercase keys are fine.
  assert.deepEqual(
    read(
      [
        'app:',
        '  resources: { cpu: 1 }',
        '# shared secrets',
        'serviceConfig:',
        '  DB: db-pass # inline comment',
        '  "QUOTED": "quoted-name"',
        "  NUMERIC_NAME: '123'",
        '  lower_case: lower-name',
      ].join('\n'),
    ),
    { DB: 'db-pass', QUOTED: 'quoted-name', NUMERIC_NAME: '123', lower_case: 'lower-name' },
  );
  // Custom object name.
  assert.deepEqual(read('mySecrets:\n  API_KEY: api-key\n', 'mySecrets'), { API_KEY: 'api-key' });
  // Anchors and Helm-style merge keys.
  assert.deepEqual(
    read('shared: &shared\n  REDIS_KEY: redis-key\nserviceConfig:\n  <<: *shared\n  DB: db-pass\n'),
    { REDIS_KEY: 'redis-key', DB: 'db-pass' },
  );
});

test('YAML: structural errors', () => {
  assert.throws(() => read('a: ['), /not valid YAML/);
  assert.throws(() => read('serviceConfig:\n  DB: a\n  DB: b\n'), /Map keys must be unique/);
  assert.throws(() => read('serviceConfig:\n  DB: a\n---\nother: 1\n'), /not valid YAML/);
  assert.throws(() => read(''), /no "serviceConfig" object/);
  assert.throws(() => read('app: {}\n'), /no "serviceConfig" object/);
  assert.throws(() => read('serviceConfig:\n  - a\n'), /no "serviceConfig" object/);
  assert.throws(() => read('serviceConfig: just-text\n'), /no "serviceConfig" object/);
  assert.throws(() => read('serviceConfig: {}\n'), /is empty/);
});

test('YAML: value errors say what is wrong', () => {
  const cases: [string, RegExp][] = [
    ['DB: 123', /DB: expected a secret name, got a number \(123\); put it in quotes/],
    ['DB: true', /DB: expected a secret name, got a boolean/],
    ['DB:', /DB: expected a secret name, got an empty value/],
    ['DB: ""', /DB: secret name is empty/],
    ['DB: [a, b]', /DB: expected a secret name, got a list/],
    ['DB:\n    x: y', /DB: expected a secret name, got a nested object/],
    ['DB: has space', /DB: "has space" is not a valid Key Vault secret name/],
    [`DB: ${'a'.repeat(128)}`, /is not a valid Key Vault secret name \(1-127/],
    ['1BAD: x', /"1BAD" is not a valid environment variable name/],
    ['MY-KEY: x', /"MY-KEY" is not a valid environment variable name/],
  ];
  for (const [entry, expected] of cases) {
    assert.throws(() => read(`serviceConfig:\n  ${entry}\n`), expected, entry);
  }
  // All problems are reported in one run.
  assert.throws(() => read('serviceConfig:\n  A: 1\n  B:\n  C: ok-name\n'), /A: .*\n.*B: /);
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
