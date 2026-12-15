// What `grant` says (argofab-45): the key goes to a file and is never shown, so mw's "shown once" notice is not passed
// on; and where Mythwright has no application project to keep the interviewer's template in, one plain sentence after
// the key says what works, what does not and what to run, with no error line where the grant succeeded.

import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { ROOT } from '../shared/brand.ts';
import { unsavedSaid } from '../cli/grant.ts';
// @ts-expect-error: a plain module of the checks, with no types of its own
import { standinFactory } from './standin-factory.mjs';

mkdirSync(join(ROOT, 'target'), { recursive: true });
const scratch = mkdtempSync(join(ROOT, 'target', 'grant-'));
const factory = await standinFactory({ file: join(scratch, 'mw.json'), token: 'standin-token' });
after(async () => {
  await factory.close();
  rmSync(scratch, { recursive: true, force: true });
});

/** `grant` run as the person runs it, against the stand-in factory with the stand-in mw. */
const grant = (config: string, more: Record<string, string> = {}) =>
  new Promise<{ status: number | null; stdout: string; stderr: string }>((done) => {
    const env: Record<string, string | undefined> = { ...process.env, ARGOFAB_CONFIG_DIR: join(scratch, config), ARGOFAB_MW: join(ROOT, 'test', 'standin-mw.mjs'), STANDIN_MW_STATE: join(scratch, `${config}.json`), STANDIN_MW_KEY: 'standin-token', ...more };
    for (const name of ['MW_TOKEN', 'MW_TOKEN_FILE', 'ARGOFAB_MW_URL']) delete env[name];
    const child = spawn(process.execPath, [join(ROOT, 'cli', 'main.ts'), 'grant', '--factory', factory.url, '--data', join(scratch, `${config}-data`)], { env });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (chunk) => (stdout += chunk));
    child.stderr.on('data', (chunk) => (stderr += chunk));
    child.on('close', (status) => done({ status, stdout, stderr }));
  });

test('with no application project, grant says the key is granted, then one sentence, and no notice or error', async () => {
  const said = await grant('bare');
  assert.equal(said.status, 0, said.stderr);
  assert.equal(said.stderr, '', 'nothing on standard error where the grant succeeded');
  assert.doesNotMatch(said.stdout, /shown once|error/i);
  assert.match(said.stdout, /holds its own key for http:\/\/127\.0\.0\.1:\d+ now/);
  const last = said.stdout.trim().split('\n').at(-1)!;
  assert.match(last, /^Everything works with this key but an interview held in a channel, .*make it with mw part set-up, then run grant again\.$/);
  assert.equal(said.stdout.match(/interviewer's template/g)?.length, 1, 'said once');
  assert.doesNotMatch(said.stdout, /factory/i);
});

test('with an application project, grant saves the template and says only that the key is granted', async () => {
  const said = await grant('application', { STANDIN_MW_APPLICATION: '1' });
  assert.equal(said.status, 0, said.stderr);
  assert.equal(said.stderr, '');
  assert.doesNotMatch(said.stdout, /interviewer's template|shown once/);
  assert.equal(said.stdout.trim().split('\n').length, 2);
});

test('where mw makes no key, what it said is passed on with what to do', async () => {
  const said = await grant('refused', { STANDIN_MW_KEY: '' });
  assert.equal(said.status, 1);
  assert.match(said.stderr, /the stand-in does not do `key/);
  assert.match(said.stderr, /grant: Mythwright made no key at .* \(it said why above\)\. Sign in there as yourself first/);
});

test('any other refusal of the template is said in the same one sentence, with why', () => {
  assert.match(unsavedSaid('error: you may not do that\n'), /^Everything works with this key but an interview held in a channel, which needs the interviewer's template \(.*\); Mythwright did not save it: you may not do that\. Run grant again once it may\.$/);
});
