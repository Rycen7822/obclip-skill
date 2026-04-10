import { mkdir, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { openInObsidian } from '../../vendor/obsidian-clipper/utils/cli-utils.js';
import { sanitizeFileName } from '../../vendor/obsidian-clipper/utils/string-utils.js';
import type { BuildNoteResult } from './build-note.js';
import { CliError, getErrorMessage } from '../utils/cli-errors.js';

interface WritableTarget {
	write: (chunk: string) => boolean;
}

export interface SaveNoteOptions {
	outputPath?: string;
	open?: boolean;
	forceUri?: boolean;
	silent?: boolean;
	stdout?: WritableTarget;
}

export interface SaveNoteResult {
	wroteToStdout: boolean;
	outputFilePath?: string;
	openResult?: string;
}

export function getSaveNoteStatusLines(result: SaveNoteResult): string[] {
	const lines: string[] = [];

	if (result.outputFilePath) {
		lines.push(`Saved note: ${result.outputFilePath}`);
	}

	if (result.openResult) {
		lines.push(`Obsidian: ${result.openResult}`);
	}

	return lines;
}

function normalizeLineEnding(content: string): string {
	return content.endsWith('\n') ? content : `${content}\n`;
}

async function pathExistsAsDirectory(targetPath: string): Promise<boolean> {
	try {
		const targetStat = await stat(targetPath);
		return targetStat.isDirectory();
	} catch {
		return false;
	}
}

function looksLikeDirectoryPath(targetPath: string): boolean {
	return /[\\/]$/.test(targetPath);
}

function getNoteFileName(noteName: string): string {
	return `${sanitizeFileName(noteName)}.md`;
}

function resolveOutputFilePath(baseOutputPath: string, note: BuildNoteResult): string {
	const resolvedOutputPath = path.resolve(baseOutputPath);
	const noteFileName = getNoteFileName(note.noteName);

	if (looksLikeDirectoryPath(baseOutputPath)) {
		return path.join(resolvedOutputPath, note.path, noteFileName);
	}

	return resolvedOutputPath;
}

async function writeNoteFile(note: BuildNoteResult, outputPath: string): Promise<string> {
	const resolvedOutputPath = path.resolve(outputPath);
	const useDirectory =
		looksLikeDirectoryPath(outputPath)
		|| await pathExistsAsDirectory(resolvedOutputPath);

	const targetFilePath = useDirectory
		? path.join(resolvedOutputPath, note.path, getNoteFileName(note.noteName))
		: resolveOutputFilePath(outputPath, note);

	try {
		await mkdir(path.dirname(targetFilePath), { recursive: true });
		await writeFile(targetFilePath, note.fullContent, 'utf8');
	} catch (error) {
		throw new CliError(
			`Failed to save note to "${targetFilePath}": ${getErrorMessage(error)}`
		);
	}

	return targetFilePath;
}

export async function saveNote(
	note: BuildNoteResult,
	options: SaveNoteOptions = {}
): Promise<SaveNoteResult> {
	const stdout = options.stdout ?? process.stdout;
	let wroteToStdout = false;
	let outputFilePath: string | undefined;
	let openResult: string | undefined;

	if (options.outputPath) {
		outputFilePath = await writeNoteFile(note, options.outputPath);
	}

	if (options.open) {
		try {
			openResult = await openInObsidian(
				note.fullContent,
				note.noteName,
				note.path,
				note.vault,
				note.behavior,
				options.silent ?? false,
				options.forceUri ?? false
			);
		} catch (error) {
			throw new CliError(`Failed to open note in Obsidian: ${getErrorMessage(error)}`);
		}
	}

	if (!options.outputPath && !options.open) {
		stdout.write(normalizeLineEnding(note.fullContent));
		wroteToStdout = true;
	}

	return {
		wroteToStdout,
		outputFilePath,
		openResult,
	};
}
