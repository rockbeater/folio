import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'folio-trash-'));
process.env.PHOTOS_DIR = path.join(tmp, 'photos');
process.env.DATA_DIR = path.join(tmp, 'data');
process.env.CACHE_DIR = path.join(tmp, 'cache');

let files: typeof import('./files');
const DAY = 24 * 60 * 60 * 1000;
const trash = path.join(tmp, 'photos', '.trash');

beforeAll(async () => {
	files = await import('./files');
});

describe('trash', () => {
	it('counts from when a gallery was deleted, not from when it was last changed', async () => {
		// A gallery last changed 60 days ago, deleted just now.
		const gallery = path.join(tmp, 'photos', 'Old wedding');
		fs.mkdirSync(path.join(gallery, 'Ceremony'), { recursive: true });
		fs.writeFileSync(path.join(gallery, 'Ceremony', 'a.jpg'), 'x');
		const old = new Date(Date.now() - 60 * DAY);
		fs.utimesSync(gallery, old, old);
		await files.moveToTrash(gallery);

		await files.purgeTrash();
		expect(fs.readdirSync(trash)).toHaveLength(1);

		// 31 days later it is removed for good.
		await files.purgeTrash(Date.now() + 31 * DAY);
		expect(fs.readdirSync(trash)).toHaveLength(0);
	});

	it('reads the deletion time from the name', () => {
		const stat = { mtimeMs: 0, ctimeMs: 0 };
		expect(files.trashedAt('2026-12-29T18-01-18-705Z_a1b2c3_cars', stat)).toBe(Date.UTC(2026, 11, 29, 18, 1, 18, 705));
		expect(files.trashedAt('cars', { mtimeMs: 5, ctimeMs: 9 })).toBe(9);
	});
});
