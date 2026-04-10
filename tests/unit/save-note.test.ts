import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { tmpdir } from 'node:os';

import { afterEach, describe, expect, test, vi } from 'vitest';

const { openInObsidianMock } = vi.hoisted(() => ({
	openInObsidianMock: vi.fn(),
}));

vi.mock('../../vendor/obsidian-clipper/utils/cli-utils.js', () => ({
	openInObsidian: openInObsidianMock,
}));

import { getSaveNoteStatusLines, saveNote } from '../../src/builder/save-note.js';
import type { BuildNoteResult } from '../../src/builder/build-note.js';

const note: BuildNoteResult = {
	templateId: 'default',
	templateName: 'Default',
	behavior: 'create',
	noteName: 'Stage 4: Article',
	path: 'Clippings/Engineering',
	vault: 'Test Vault',
	markdownContent: 'Hello world.',
	frontmatter: '---\ntitle: "Stage 4 Article"\n---\n',
	body: 'Hello world.',
	fullContent: '---\ntitle: "Stage 4 Article"\n---\nHello world.',
	properties: [],
	propertyTypes: {},
	variables: {},
};

let tempDir: string | undefined;

afterEach(async () => {
	openInObsidianMock.mockReset();
	if (tempDir) {
		await rm(tempDir, { recursive: true, force: true });
		tempDir = undefined;
	}
});

describe('saveNote', () => {
	test('writes to stdout by default', async () => {
		let output = '';

		const result = await saveNote(note, {
			stdout: {
				write(chunk: string) {
					output += chunk;
					return true;
				},
			},
		});

		expect(result.wroteToStdout).toBe(true);
		expect(output).toBe(`${note.fullContent}\n`);
	});

	test('writes markdown into the target directory and preserves template path', async () => {
		tempDir = await mkdtemp(path.join(tmpdir(), 'obclip-save-note-'));

		const result = await saveNote(note, {
			outputPath: tempDir,
		});

		const expectedPath = path.join(
			tempDir,
			'Clippings',
			'Engineering',
			'Stage 4 Article.md'
		);
		const content = await readFile(expectedPath, 'utf8');

		expect(result.wroteToStdout).toBe(false);
		expect(result.outputFilePath).toBe(expectedPath);
		expect(content).toBe(note.fullContent);
	});

	test('writes markdown to an explicit file path when output target is a file', async () => {
		tempDir = await mkdtemp(path.join(tmpdir(), 'obclip-save-note-file-'));
		const targetFile = path.join(tempDir, 'custom-output.md');

		const result = await saveNote(note, {
			outputPath: targetFile,
		});

		const content = await readFile(targetFile, 'utf8');

		expect(result.wroteToStdout).toBe(false);
		expect(result.outputFilePath).toBe(targetFile);
		expect(content).toBe(note.fullContent);
	});

	test('opens the built note in Obsidian when requested', async () => {
		openInObsidianMock.mockResolvedValue('Opened in Obsidian');

		const result = await saveNote(note, {
			open: true,
			forceUri: true,
			silent: true,
		});

		expect(openInObsidianMock).toHaveBeenCalledWith(
			note.fullContent,
			note.noteName,
			note.path,
			note.vault,
			note.behavior,
			true,
			true
		);
		expect(result.openResult).toBe('Opened in Obsidian');
		expect(result.wroteToStdout).toBe(false);
	});

	test('formats status lines for saved files and obsidian opens', () => {
		expect(getSaveNoteStatusLines({
			wroteToStdout: false,
			outputFilePath: 'D:\\data\\Clippings\\Article.md',
			openResult: 'Opened in Obsidian (vault: Work)',
		})).toEqual([
			'Saved note: D:\\data\\Clippings\\Article.md',
			'Obsidian: Opened in Obsidian (vault: Work)',
		]);
	});

	test('wraps save failures with the target file path', async () => {
		tempDir = await mkdtemp(path.join(tmpdir(), 'obclip-save-note-error-'));
		const blockerFile = path.join(tempDir, 'blocked-parent');
		const targetFile = path.join(blockerFile, 'note.md');

		await writeFile(blockerFile, 'not a directory', 'utf8');

		await expect(saveNote(note, {
			outputPath: targetFile,
		})).rejects.toThrow(`Failed to save note to "${targetFile}"`);
	});

	test('wraps obsidian open failures with a stable cli message', async () => {
		openInObsidianMock.mockRejectedValue(new Error('obsidian cli not found'));

		await expect(saveNote(note, {
			open: true,
		})).rejects.toThrow('Failed to open note in Obsidian: obsidian cli not found');
	});
});
