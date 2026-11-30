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
  assert.throws(() => read('serviceConfig:\n  DB: a\n---\nother: 1\n'), /not valid YAML/);
  assert.throws(() => read(''), /no "serviceConfig" object/);
  assert.throws(() => read('app: {}\n'), /no "serviceConfig" object/);
  assert.throws(() => read('serviceConfig:\n  - a\n'), /no "serviceConfig" object/);
  assert.throws(() => read('serviceConfig: just-text\n'), /no "serviceConfig" object/);
  assert.throws(() => read('serviceConfig: {}\n'), /is empty/);
});

test('YAML: duplicate keys are listed by name, path and line', () => {
  const yaml = [
    'app:', //                1
    '  replicas: 1', //       2
    '  replicas: 2', //       3
    'serviceConfig:', //      4
    '  DB: a', //             5
    '  API: b', //            6
    '  DB: c', //             7
    '  API: d', //            8
    '  DB: e', //             9
  ].join('\n');
  assert.throws(
    () => read(yaml),
    (error: Error) => {
      assert.equal(
        error.message,
        'Duplicate keys in v.yaml:\n' +
          '  - app.replicas (lines 2, 3)\n' +
          '  - serviceConfig.DB (lines 5, 7, 9)\n' +
          '  - serviceConfig.API (lines 6, 8)',
      );
      return true;
    },
  );
});

test('YAML: value errors say what is wrong, with line numbers', () => {
  const cases: [string, RegExp][] = [
    ['DB: 123', /line 2: DB: expected a secret name, got a number \(123\); put it in quotes/],
    ['DB: true', /DB: expected a secret name, got a boolean/],
    ['DB:', /DB: expected a secret name, got an empty value/],
    ['DB: ""', /DB: secret name is empty/],
    ['DB: [a, b]', /DB: expected a secret name, got a list/],
    ['DB:\n    x: y', /DB: expected a secret name, got a nested object/],
    [`DB: ${'a'.repeat(128)}`, /DB: secret name is longer than 127 characters/],
    ['1BAD: x', /line 2: "1BAD" must not start with a digit/],
  ];
  for (const [entry, expected] of cases) {
    assert.throws(() => read(`serviceConfig:\n  ${entry}\n`), expected, entry);
  }
  // All problems are reported in one run, each with its line.
  assert.throws(
    () => read('serviceConfig:\n  A: 1\n  B:\n  C: ok-name\n'),
    /line 2: A: .*\n.*line 3: B: /,
  );
});

test('special characters: only - in secret names and _ in variable names', () => {
  // Every printable ASCII special character, plus space, tab and newline.
  const specials = [...' !"#$%&\'()*+,./:;<=>?@[\\]^`{|}~\t\n'];
  // JSON strings are valid YAML double-quoted scalars, so any character can be written.
  const rejects = (yaml: string, expected: string) =>
    assert.throws(
      () => read(yaml),
      (error: Error) => error.message.includes(expected),
      expected,
    );
  for (const char of [...specials, '_']) {
    rejects(
      `serviceConfig:\n  DB: ${JSON.stringify(`a${char}b`)}\n`,
      `contains ${JSON.stringify(char)}; Key Vault secret names may only use letters, digits and -`,
    );
  }
  for (const char of [...specials, '-']) {
    rejects(
      `serviceConfig:\n  ${JSON.stringify(`A${char}B`)}: ok-name\n`,
      `contains ${JSON.stringify(char)}; variable names may only use letters, digits and _`,
    );
  }
  // Allowed: - in secret names, _ in variable names, letters and digits in both.
  assert.deepEqual(read('serviceConfig:\n  My_Key_2: my-secret-2\n'), { My_Key_2: 'my-secret-2' });
});

test('FIX-2: shell metacharacters in names are rejected before reaching az', () => {
  assert.throws(
    () => read("serviceConfig:\n  DB: 'x\"; rm -rf ~'\n"),
    /secret name "x\\"; rm -rf ~" contains "\\"" ";" " " "~"/,
  );
  assert.throws(
    () => read('serviceConfig:\n  "A=B\\nC": x\n'),
    /contains "=" "\\n"; variable names/,
  );
});
