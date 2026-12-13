import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { resolve, join, basename } from 'node:path';
import { spawnSync } from 'node:child_process';
import { randomBytes, pbkdf2Sync, createCipheriv, createHash } from 'node:crypto';

// Usage: node scripts/package-private-review.mjs archive.zip output-directory
// Read the password from standard input. Never put it in source or command arguments.
const [archivePath, outputPath] = process.argv.slice(2);
if (!archivePath || !outputPath) throw new Error('Provide an archive and output directory.');
const password = readFileSync(0, 'utf8').replace(/\r?\n$/, '');
if (!password) throw new Error('A password is required on standard input.');
const archive = readFileSync(archivePath);
const metadata = spawnSync('python3', ['-c', `
import json, mimetypes, struct, sys, zipfile
files = {}
with zipfile.ZipFile(sys.argv[1]) as archive, open(sys.argv[1], 'rb') as raw:
    for item in archive.infolist():
        if item.is_dir():
            continue
        if item.filename.startswith('/') or '..' in item.filename.split('/'):
            raise ValueError('Unsafe archive path')
        if item.compress_type not in (0, 8) or item.flag_bits & 1:
            raise ValueError('Unsupported compression or encrypted ZIP entry')
        raw.seek(item.header_offset + 26)
        name_size, extra_size = struct.unpack('<HH', raw.read(4))
        mime = mimetypes.guess_type(item.filename)[0] or 'text/plain'
        files[item.filename] = dict(offset=item.header_offset+30+name_size+extra_size,
            compressedSize=item.compress_size, size=item.file_size,
            compression=item.compress_type, mime=mime)
print(json.dumps(files))
`, resolve(archivePath)], { encoding: 'utf8', maxBuffer: 4 * 1024 * 1024 });
if (metadata.status !== 0) throw new Error(metadata.stderr);
const files = JSON.parse(metadata.stdout);
const entry = files['study.json'] ? 'study.json' : 'MetaHarness/Start.html';
if (!files[entry]) throw new Error('Missing the review entry.');
const iterations = 600000;
const salt = randomBytes(16);
const key = pbkdf2Sync(password, salt, iterations, 32, 'sha256');
// Limit bandwidth for individual page jumps while keeping the entry document in the first chunk.
const chunkSize = entry === 'study.json' ? 256 * 1024 : 1500 * 1024;
const generation = randomBytes(8).toString('hex');
const directory = join(outputPath, generation);
mkdirSync(directory, { recursive: true });
function encrypt(name, bytes) {
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', key, iv);
    cipher.setAAD(Buffer.from(generation + '/' + name));
    const encrypted = Buffer.concat([iv, cipher.update(bytes), cipher.final(), cipher.getAuthTag()]);
    writeFileSync(join(directory, name), encrypted);
}
const count = Math.ceil(archive.length / chunkSize);
for (let i = 0; i < count; i++) {
    encrypt(i + '.bin', archive.subarray(i * chunkSize, (i + 1) * chunkSize));
}
encrypt('manifest.bin', Buffer.from(JSON.stringify({
    entry, files, chunkSize, count,
    archive: { name: basename(archivePath), size: archive.length,
        sha256: createHash('sha256').update(archive).digest('hex') }
})));
writeFileSync(join(outputPath, 'package.json'), JSON.stringify({
    version: 1, generation, iterations, salt: salt.toString('base64')
}) + '\n');
console.log(`Encrypted ${Object.keys(files).length} files in ${count} chunks (${archive.length} bytes).`);
