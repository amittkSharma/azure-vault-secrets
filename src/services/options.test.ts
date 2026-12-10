import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { readConfigFile } from '../utils/readFile';
import { parseCliArgs, resolvePaths, resolveVault } from './options';
import { validateSourceFile } from './validateInputFile';
import { writeSecrets } from './writeSecrets';

const tmp = () => realpathSync(mkdtempSync(join(tmpdir(), 'akv-')));

test('CLI-1: flags, --path/--outDir aliases, unknown flags rejected', () => {
  assert.deepEqual(parseCliArgs(['--vault', 'v1', '--path=cfg/values.yaml', '--outDir', 'out']), {
    vault: 'v1',
    env: undefined,
    source: 'cfg/values.yaml',
    target: join('out', '.env'),
    object: undefined,
    config: undefined,
  });
  assert.equal(parseCliArgs(['--source', 's', '--path', 'p']).source, 's');
  assert.throws(() => parseCliArgs(['--valut', 'x']), /Unknown option/);
});

test('ENV-1: vault precedence is --vault > --env > azVault', () => {
  const config = {
    azVault: 'default-vault',
    environments: { test: 'test-vault', prod: 'prod-vault' },
  };
  assert.equal(resolveVault({}, config, 'c.yaml'), 'default-vault');
  assert.equal(resolveVault({ env: 'prod' }, config, 'c.yaml'), 'prod-vault');
  assert.equal(resolveVault({ env: 'prod', vault: 'explicit' }, config, 'c.yaml'), 'explicit');
  assert.equal(resolveVault({}, undefined, 'c.yaml'), undefined);
  assert.throws(
    () => resolveVault({ env: 'stage' }, config, 'c.yaml'),
    /Unknown --env "stage".*test, prod/,
  );
  assert.throws(
    () => resolveVault({ env: 'test' }, { azVault: 'x' }, 'c.yaml'),
    /needs an "environments:" map/,
  );
});

test('CLI-1: paths accept a file or a directory; flags override config', () => {
  const dir = tmp();
  mkdirSync(join(dir, 'cfg'));
  const cwd = process.cwd();
  process.chdir(dir);
  try {
    assert.deepEqual(resolvePaths({}, undefined), {
      source: join(dir, 'values.yaml'),
      target: join(dir, '.env'),
      objectName: 'serviceConfig',
    });
    const fromDir = resolvePaths({ source: 'cfg', target: 'new-dir/' }, undefined);
    assert.equal(fromDir.source, join(dir, 'cfg', 'values.yaml'));
    assert.equal(fromDir.target, join(dir, 'new-dir', '.env'));
    const config = {
      completeSourceFilePath: '/c/values.yaml',
      completeTargetFilePath: '/c/.env',
      objectName: 'o',
    };
    assert.equal(resolvePaths({}, config).objectName, 'o');
    assert.equal(
      resolvePaths({ source: 'cfg/x.yaml', object: 'p' }, config).source,
      join(dir, 'cfg', 'x.yaml'),
    );
    assert.equal(resolvePaths({ source: 'cfg/x.yaml', object: 'p' }, config).objectName, 'p');
  } finally {
    process.chdir(cwd);
  }
});

test('config: paths resolve relative to the config file; bad shapes rejected', () => {
  const dir = tmp();
  const file = join(dir, 'azureVault.yaml');
  writeFileSync(
    file,
    'azVault: v\ncompleteSourceFilePath: serviceConfig/values.yaml\nenvironments:\n  test: t\n',
  );
  const config = readConfigFile(file);
  assert.equal(config?.completeSourceFilePath, join(dir, 'serviceConfig', 'values.yaml'));
  assert.deepEqual(config?.environments, { test: 't' });
  assert.equal(readConfigFile(join(dir, 'missing.yaml')), undefined);
  writeFileSync(file, 'environments: [a, b]\n');
  assert.throws(() => readConfigFile(file), /must map environment names/);
  writeFileSync(file, '- just a list\n');
  assert.throws(() => readConfigFile(file), /must be a YAML mapping/);
});

test('0600: new .env is owner-only and an existing world-readable one is tightened', async () => {
  const dir = tmp();
  const fresh = join(dir, 'new.env');
  await writeSecrets({ A: '1' }, fresh);
  assert.equal(statSync(fresh).mode & 0o777, 0o600);

  const existing = join(dir, 'existing.env');
  writeFileSync(existing, 'B=2\n', { mode: 0o644 });
  await writeSecrets({ A: '1' }, existing);
  assert.equal(statSync(existing).mode & 0o777, 0o600);
});

test('extension: YAML files must end in .yaml or .yml', () => {
  const dir = tmp();
  for (const name of ['a.yaml', 'b.yml', 'C.YAML']) {
    writeFileSync(join(dir, name), 'serviceConfig: {}\n');
    assert.doesNotThrow(() => validateSourceFile(join(dir, name)), name);
  }
  writeFileSync(join(dir, 'values.json'), '{}');
  assert.throws(
    () => validateSourceFile(join(dir, 'values.json')),
    /must be a \.yaml or \.yml file/,
  );
  assert.throws(() => validateSourceFile(join(dir, 'values')), /must be a \.yaml or \.yml file/);
  assert.throws(() => validateSourceFile(join(dir, 'missing.yaml')), /missing\.yaml not found/);
  assert.throws(() => readConfigFile(join(dir, 'config.json')), /must be a \.yaml or \.yml file/);
});

test('config: settings must be text', () => {
  const file = join(tmp(), 'azureVault.yaml');
  writeFileSync(file, 'azVault: 123\nobjectName:\n');
  assert.throws(() => readConfigFile(file), /azVault, objectName in .* must be text/);
});

test('CLI: --version prints the package version', () => {
  const { version } = JSON.parse(readFileSync(join(__dirname, '..', '..', 'package.json'), 'utf8'));
  for (const flag of ['--version', '-v']) {
    const out = execFileSync(
      process.execPath,
      ['-r', 'ts-node/register', join(__dirname, '..', 'index.ts'), flag],
      {
        encoding: 'utf8',
      },
    );
    assert.equal(out, `${version}\n`);
  }
});
