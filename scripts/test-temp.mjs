// Loaded before every test file (see the "test" script). Tests make their folders with os.tmpdir(); this points that
// at one folder per test file and deletes it when the file is done, so test runs never pile up in the system temp
// folder (the install tests copy the whole package, reference videos included, each time).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'cirg-test-'));
for (const name of ['TMPDIR', 'TEMP', 'TMP']) process.env[name] = root;
process.on('exit', () => fs.rmSync(root, { recursive: true, force: true }));
