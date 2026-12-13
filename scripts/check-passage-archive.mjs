// Usage: node scripts/check-passage-archive.mjs /path/to/mobile/review.zip [path/to/passages]
// With a second path, also test the deployed package using the password on stdin.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { runInNewContext } from 'node:vm';
import { openArchive } from '../static/blog/metaharness-review/archive.js';

const [zip, deployed] = process.argv.slice(2);
if (!zip) throw Error('Provide a path to the private review.zip and its sibling manifest.json.');
const expectedZip = readFileSync(zip);
const expectedStudy = readFileSync(join(dirname(zip), 'manifest.json'));
const hash = data => createHash('sha256').update(data).digest('hex');
const source = new URL('../static/vendor/katex/katex.min.js', import.meta.url);
const context = {};
runInNewContext(readFileSync(source, 'utf8'), context, { filename: 'katex.min.js' });

// Check permitted keys at every level. A new source field, judge label, or reason must fail the test.
function fields(obj, keys) {
    assert.deepEqual(Object.keys(obj).sort(), keys.split(' ').sort());
}

function validateStudy(data) {
    fields(data, 'version readers items manifest');
    assert.equal(data.version, 'mh-spans-1');
    const { manifest, ...body } = data;
    // The private builder emits canonical, key-sorted JSON.
    assert.equal(hash(JSON.stringify(body)), manifest);
    assert.equal(Object.keys(data.readers).length, 3);
    assert.equal(new Set(Object.values(data.readers)).size, 3);
    assert.equal(data.items.length, 20);
    assert.equal(new Set(data.items.map(item => item.id)).size, 20);
    const images = new Map();
    let formulas = 0;
    for (const item of data.items) {
        fields(item, 'id pages paragraphs tokens');
        assert.match(item.id, /^[a-f0-9]{16}$/);
        assert.ok(item.pages.length && item.paragraphs.length && item.tokens.length);
        for (const page of item.pages) {
            fields(page, 'page path sha');
            assert.ok(Number.isInteger(page.page) && page.page > 0);
            assert.match(page.sha, /^[a-f0-9]{64}$/);
            assert.equal(page.path, 'pages/' + page.sha.slice(0, 20) + '.webp');
            images.set(page.path, page.sha);
        }
        const paragraphs = item.paragraphs.map(() => '');
        let last = 0;
        for (const token of item.tokens) {
            fields(token, 'math p space t');
            const { math, p, space, t } = token;
            assert.ok(Number.isInteger(p) && p >= last && p < paragraphs.length);
            last = p;
            assert.equal(typeof space, 'boolean');
            assert.equal(math, t.startsWith('$'));
            paragraphs[p] += (space ? ' ' : '') + t;
            if (math) {
                const displayMode = t.startsWith('$$');
                const length = displayMode ? 2 : 1;
                assert.ok(t.endsWith('$'.repeat(length)) && t.length > length * 2);
                const output = context.katex.renderToString(t.slice(length, -length), {
                    displayMode, throwOnError: true, strict: 'error', trust: false
                });
                assert.ok(output.includes('class="katex"') && !output.includes('katex-error'));
                formulas++;
            }
        }
        assert.ok(paragraphs.every(p => p.trim()));
        assert.deepEqual(paragraphs, item.paragraphs);
    }
    assert.equal(images.size, 21);
    assert.ok(formulas > 0);
    return { images, formulas };
}

async function checkPackage(dir, password, kind) {
    const base = resolve(dir) + sep;
    const directory = pathToFileURL(base);
    // Exercise the browser loader directly against files. No server or remote requests.
    globalThis.fetch = async url => {
        const file = fileURLToPath(url);
        assert.ok(file.startsWith(base));
        return new Response(readFileSync(file));
    };
    await assert.rejects(openArchive(password + 'x', directory), /incorrect/);
    const archive = await openArchive(password, directory);
    const { entry, files, archive: info } = archive.manifest;
    assert.equal(entry, 'study.json');
    assert.equal(info.sha256, hash(expectedZip));
    assert.equal(info.size, expectedZip.length);
    const study = await archive.file(entry);
    assert.equal(study.type, 'application/json');
    assert.equal(hash(new Uint8Array(await study.arrayBuffer())), hash(expectedStudy));
    const { images, formulas } = validateStudy(JSON.parse(await study.text()));
    assert.deepEqual(Object.keys(files).sort(), [entry, ...images.keys()].sort());
    for (const [name, digest] of images) {
        const page = await archive.file(name);
        assert.equal(page.type, 'image/webp');
        const bytes = Buffer.from(await page.arrayBuffer());
        assert.equal(hash(bytes), digest);
        assert.equal(bytes.toString('ascii', 8, 12), 'WEBP');
    }
    const zipCopy = await archive.zip(() => {});
    assert.equal(hash(new Uint8Array(await zipCopy.arrayBuffer())), info.sha256);
    console.log('PASS', kind, '· 20 passages ·', formulas, 'formulas · 21 pages · wrong password rejected · exact ZIP recovered');
}

const previousFetch = globalThis.fetch;
const temp = mkdtempSync(join(tmpdir(), 'passage-archive-'));
try {
    const oneTime = randomBytes(32).toString('hex');
    const writer = fileURLToPath(new URL('./package-private-review.mjs', import.meta.url));
    execFileSync(process.execPath, [writer, resolve(zip), temp], { input: oneTime });
    await checkPackage(temp, oneTime, 'fresh package');
    if (deployed) {
        const password = readFileSync(0, 'utf8').replace(/\r?\n$/, '');
        if (!password) throw Error('Supply the deployed password on stdin.');
        await checkPackage(deployed, password, 'deployed package');
    }
} finally {
    globalThis.fetch = previousFetch;
    rmSync(temp, { recursive: true, force: true });
}
