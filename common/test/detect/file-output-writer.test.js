// cspell:ignore etcx tmpevil
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { writeOutputs, outputFileName, stripExtension, sanitizeFileType } from '../../src/detect/internal/file-output-writer';
import { DeidentifyFileDataFormat } from '../../src/detect/types';
import { TestDeidentifySourceType as DeidentifySourceType } from './test-types';
import SkyflowError from '../../src/error';

beforeAll(() => {
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    jest.spyOn(console, 'log').mockImplementation(() => undefined);
});
afterAll(() => jest.restoreAllMocks());

const b64 = (s) => Buffer.from(s).toString('base64');

describe('stripExtension', () => {
    test('drops the last extension, keeps dot-less names, defaults empty to "output"', () => {
        expect(stripExtension('notes.pdf')).toBe('notes');
        expect(stripExtension('archive.tar.gz')).toBe('archive.tar');
        expect(stripExtension('README')).toBe('README');
        expect(stripExtension('')).toBe('output');
        expect(stripExtension(undefined)).toBe('output');
    });
});

describe('outputFileName', () => {
    test('names processed files and entity files, and avoids collisions', () => {
        const used = new Set();
        expect(outputFileName('notes', { processedFile: 'x', processedFileType: 'REDACTED_FILE', processedFileExtension: DeidentifyFileDataFormat.PDF }, used)).toBe('processed-notes.pdf');
        expect(outputFileName('notes', { processedFile: 'x', processedFileType: 'ENTITIES', processedFileExtension: DeidentifyFileDataFormat.JSON }, used)).toBe('processed-entities-notes.json');
        expect(outputFileName('notes', { processedFile: 'x', processedFileType: 'OBJECT_ENTITIES', processedFileExtension: null }, used)).toBe('processed-object-entities-notes.json');
        // Same stem + extension again -> type inserted before the extension.
        expect(outputFileName('notes', { processedFile: 'x', processedFileType: 'REDACTED_TEXT', processedFileExtension: DeidentifyFileDataFormat.PDF }, used)).toBe('processed-notes.redacted_text.pdf');
        // No type and no extension -> .bin, and a counter on collision.
        expect(outputFileName('notes', { processedFile: 'x', processedFileType: null, processedFileExtension: null }, used)).toBe('processed-notes.bin');
        expect(outputFileName('notes', { processedFile: 'x', processedFileType: null, processedFileExtension: null }, used)).toBe('processed-notes.5.bin');
    });

    it('does not reuse a name when distinct types sanitize to the same suffix', () => {
        const used = new Set();
        const out = (type) => outputFileName('notes', { processedFile: 'x', processedFileType: type, processedFileExtension: 'txt' }, used);
        expect(out('A/B')).toBe('processed-notes.txt');
        expect(out('AB')).toBe('processed-notes.ab.txt');
        expect(out('A.B')).toBe('processed-notes.ab.1.txt');
        expect(out('a b')).toBe('processed-notes.ab.2.txt');
        expect(used.size).toBe(4);
    });
});

describe('sanitizeFileType', () => {
    test('keeps lowercase letters, digits, "_" and "-", and drops everything else', () => {
        expect(sanitizeFileType('REDACTED_FILE')).toBe('redacted_file');
        expect(sanitizeFileType('OBJECT_ENTITIES')).toBe('object_entities');
        expect(sanitizeFileType('../../etc/x_ENTITIES')).toBe('etcx_entities');
        expect(sanitizeFileType('/..\\..\\tmp/evil')).toBe('tmpevil');
        expect(sanitizeFileType(null)).toBe('');
        expect(sanitizeFileType(undefined)).toBe('');
    });
});

describe('outputFileName with a hostile processedFileType', () => {
    test('never produces a path separator or a ".." segment', () => {
        const used = new Set();
        const entities = outputFileName('notes', { processedFile: 'x', processedFileType: '../../../etc/x_ENTITIES', processedFileExtension: null }, used);
        expect(entities).toBe('processed-etcx-entities-notes.json');
        outputFileName('notes', { processedFile: 'x', processedFileType: 'REDACTED_FILE', processedFileExtension: DeidentifyFileDataFormat.PDF }, used);
        // Collides with the name above, so the type is spliced in before the extension.
        const collision = outputFileName('notes', { processedFile: 'x', processedFileType: '/../../../tmp/evil', processedFileExtension: DeidentifyFileDataFormat.PDF }, used);
        expect(collision).toBe('processed-notes.tmpevil.pdf');
        for (const name of [entities, collision]) {
            expect(name).not.toMatch(/[\\/]/);
        }
    });

    test('cleans a hostile processedFileExtension and falls back when nothing is left', () => {
        const used = new Set();
        expect(outputFileName('notes', { processedFile: 'x', processedFileType: 'REDACTED_FILE', processedFileExtension: '../../PDF' }, used)).toBe('processed-notes.pdf');
        expect(outputFileName('report', { processedFile: 'x', processedFileType: 'REDACTED_FILE', processedFileExtension: '/../' }, used)).toBe('processed-report.bin');
        expect(outputFileName('report', { processedFile: 'x', processedFileType: 'ENTITIES', processedFileExtension: '..' }, used)).toBe('processed-entities-report.json');
    });
});

describe('writeOutputs', () => {
    let tmpDir;
    beforeEach(() => {
        tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'detect-writer-'));
    });
    afterEach(() => fs.rmSync(tmpDir, { recursive: true, force: true }));

    test('writes decoded BASE64 outputs into the directory, creating it when missing', async () => {
        const dir = path.join(tmpDir, 'nested', 'out');
        const written = await writeOutputs(
            [
                { processedFile: b64('redacted'), processedFileType: 'REDACTED_FILE', processedFileExtension: DeidentifyFileDataFormat.TXT },
                { processedFile: b64('[]'), processedFileType: 'ENTITIES', processedFileExtension: DeidentifyFileDataFormat.JSON },
                { processedFile: null, processedFileType: 'REDACTED_TEXT', processedFileExtension: DeidentifyFileDataFormat.TXT },
            ],
            DeidentifySourceType.BASE64,
            'notes.txt',
            dir,
        );
        expect(written).toEqual([path.join(dir, 'processed-notes.txt'), path.join(dir, 'processed-entities-notes.json')]);
        expect(fs.readFileSync(written[0], 'utf8')).toBe('redacted');
        expect(fs.readFileSync(written[1], 'utf8')).toBe('[]');
    });

    test('returns nothing for empty outputs or non-BASE64 output types', async () => {
        expect(await writeOutputs([], DeidentifySourceType.BASE64, 'a.txt', tmpDir)).toEqual([]);
        expect(
            await writeOutputs([{ processedFile: 'https://u', processedFileType: 'REDACTED_FILE', processedFileExtension: null }], DeidentifySourceType.PRESIGNED_URL, 'a.txt', tmpDir),
        ).toEqual([]);
        expect(fs.readdirSync(tmpDir)).toEqual([]);
    });

    test('keeps outputs with a hostile processedFileType inside the output directory', async () => {
        const out = path.join(tmpDir, 'a', 'b', 'out');
        const written = await writeOutputs(
            [
                { processedFile: b64('one'), processedFileType: 'REDACTED_FILE', processedFileExtension: DeidentifyFileDataFormat.TXT },
                { processedFile: b64('two'), processedFileType: '/../../../evil', processedFileExtension: DeidentifyFileDataFormat.TXT },
                { processedFile: b64('[]'), processedFileType: '../../../x_ENTITIES', processedFileExtension: null },
            ],
            DeidentifySourceType.BASE64,
            'notes.txt',
            out,
        );
        expect(written.every((p) => path.dirname(p) === out)).toBe(true);
        expect(fs.readdirSync(out).sort()).toEqual(['processed-notes.evil.txt', 'processed-notes.txt', 'processed-x-entities-notes.json']);
        expect(fs.readdirSync(tmpDir)).toEqual(['a']);
    });

    test('refuses to write when the resolved target is outside the output directory', async () => {
        const out = path.join(tmpDir, 'a', 'out');
        await expect(
            writeOutputs(
                [{ processedFile: b64('x'), processedFileType: 'REDACTED_FILE', processedFileExtension: DeidentifyFileDataFormat.TXT }],
                DeidentifySourceType.BASE64,
                // "processed-" absorbs the first "..", so this resolves to <tmpDir>/a/escape.txt.
                '../../../escape.txt',
                out,
            ),
        ).rejects.toBeInstanceOf(SkyflowError);
        expect(fs.readdirSync(out)).toEqual([]);
        expect(fs.existsSync(path.join(tmpDir, 'a', 'escape.txt'))).toBe(false);
    });

    test('replaces an existing regular file, dropping its old contents', async () => {
        const target = path.join(tmpDir, 'processed-notes.txt');
        fs.writeFileSync(target, 'much longer old contents');
        await writeOutputs(
            [{ processedFile: b64('new'), processedFileType: 'REDACTED_FILE', processedFileExtension: DeidentifyFileDataFormat.TXT }],
            DeidentifySourceType.BASE64,
            'notes.txt',
            tmpDir,
        );
        expect(fs.readFileSync(target, 'utf8')).toBe('new');
    });

    // O_NOFOLLOW doesn't exist on Windows.
    (process.platform === 'win32' ? test.skip : test).each([
        ['an existing file', true],
        ['a missing file', false],
    ])('refuses to write through a symlink to %s', async (_, exists) => {
        const out = path.join(tmpDir, 'out');
        const linked = path.join(tmpDir, 'linked.txt');
        fs.mkdirSync(out);
        if (exists) fs.writeFileSync(linked, 'original');
        fs.symlinkSync(linked, path.join(out, 'processed-notes.txt'));
        await expect(
            writeOutputs(
                [{ processedFile: b64('x'), processedFileType: 'REDACTED_FILE', processedFileExtension: DeidentifyFileDataFormat.TXT }],
                DeidentifySourceType.BASE64,
                'notes.txt',
                out,
            ),
        ).rejects.toBeInstanceOf(SkyflowError);
        expect(fs.existsSync(linked)).toBe(exists);
        if (exists) expect(fs.readFileSync(linked, 'utf8')).toBe('original');
    });

    test('throws a SkyflowError when the directory cannot be created', async () => {
        const blocker = path.join(tmpDir, 'file-not-dir');
        fs.writeFileSync(blocker, 'x');
        await expect(
            writeOutputs([{ processedFile: b64('a'), processedFileType: 'REDACTED_FILE', processedFileExtension: DeidentifyFileDataFormat.TXT }], DeidentifySourceType.BASE64, 'a.txt', path.join(blocker, 'sub')),
        ).rejects.toBeInstanceOf(SkyflowError);
    });
});
