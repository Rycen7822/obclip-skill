import process from 'node:process';

import { extractPageFromUrl } from './browser/extract-page.js';
import { buildNote } from './builder/build-note.js';
import { resolveTemplate } from './builder/resolve-template.js';
import { getSaveNoteStatusLines, saveNote } from './builder/save-note.js';
import { HELP_TEXT, parseArgs, VERSION } from './utils/cli-args.js';
import { CliError, formatCliError } from './utils/cli-errors.js';

async function main(): Promise<void> {
  const command = parseArgs(process.argv.slice(2));

  if (command.kind === 'help') {
    process.stdout.write(`${HELP_TEXT}\n`);
    return;
  }

  if (command.kind === 'version') {
    process.stdout.write(`${VERSION}\n`);
    return;
  }

  const payload = await extractPageFromUrl(command.url, {
    headless: command.headless,
    browserExecutablePath: command.browserExecutablePath,
    browserProfilePath: command.browserProfilePath,
    settleDelayMs: command.settleDelayMs,
    waitSelector: command.waitSelector,
  });
  const template = await resolveTemplate(command.templatePath, payload);

  const note = await buildNote(payload, template, {
    vaultOverride: command.vault,
  });

  const saveResult = await saveNote(note, {
    outputPath: command.outputPath,
    open: command.open,
    forceUri: command.forceUri,
    silent: command.silent,
    stdout: process.stdout,
  });

  for (const line of getSaveNoteStatusLines(saveResult)) {
    process.stderr.write(`${line}\n`);
  }
}

void main().catch((error: unknown) => {
  process.stderr.write(`${formatCliError(error)}\n`);
  process.exitCode = error instanceof CliError ? error.exitCode : 1;
});
