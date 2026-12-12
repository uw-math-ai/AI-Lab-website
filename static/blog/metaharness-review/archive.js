const encoder = new TextEncoder();

export async function deriveKey(password, config) {
    const material = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey({
        name: 'PBKDF2', hash: 'SHA-256', iterations: config.iterations,
        salt: Uint8Array.from(atob(config.salt), c => c.charCodeAt(0))
    }, material, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
}

export async function decrypt(bytes, key, generation, name) {
    const data = new Uint8Array(bytes);
    return crypto.subtle.decrypt({
        name: 'AES-GCM', iv: data.subarray(0, 12),
        additionalData: encoder.encode(generation + '/' + name)
    }, key, data.subarray(12));
}

async function responseBytes(url) {
    const response = await fetch(url);
    if (!response.ok) throw new Error('The review files could not be loaded. Please try again.');
    return response.arrayBuffer();
}

export async function openArchive(password, base = new URL('./', import.meta.url)) {
    const response = await fetch(new URL('package.json', base), { cache: 'no-store' });
    if (!response.ok) throw new Error('The review could not be loaded. Please try again.');
    const config = await response.json();
    const key = await deriveKey(password, config);
    const directory = new URL(config.generation + '/', base);
    const encrypted = await responseBytes(new URL('manifest.bin', directory));
    let plaintext;
    try {
        plaintext = await decrypt(encrypted, key, config.generation, 'manifest.bin');
    } catch {
        throw new Error('The password is incorrect. Please try again.');
    }
    const manifest = JSON.parse(new TextDecoder().decode(plaintext));
    const chunks = new Map();
    async function chunk(index) {
        if (chunks.has(index)) return chunks.get(index);
        const name = index + '.bin';
        // Adjacent pages often share a chunk. Reuse in-flight requests across both panes.
        const pending = responseBytes(new URL(name, directory))
            .then(bytes => decrypt(bytes, key, config.generation, name))
            .then(bytes => new Uint8Array(bytes));
        chunks.set(index, pending);
        if (chunks.size > 8) chunks.delete(chunks.keys().next().value);
        try {
            return await pending;
        } catch (error) {
            if (chunks.get(index) === pending) chunks.delete(index);
            throw error;
        }
    }
    async function file(path) {
        const entry = manifest.files[path];
        if (!entry) throw new Error('This file is not included in the review package.');
        const parts = [];
        const end = entry.offset + entry.compressedSize;
        for (let index = Math.floor(entry.offset / manifest.chunkSize); index * manifest.chunkSize < end; index++) {
            const bytes = await chunk(index);
            const start = index * manifest.chunkSize;
            parts.push(bytes.subarray(Math.max(0, entry.offset - start), Math.min(bytes.length, end - start)));
        }
        const compressed = new Blob(parts);
        const data = entry.compression === 8
            ? await new Response(compressed.stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()
            : await compressed.arrayBuffer();
        if (data.byteLength !== entry.size) throw new Error('The review file is incomplete. Please try again.');
        return new Blob([data], { type: entry.mime });
    }
    async function zip(progress) {
        const parts = [];
        for (let index = 0; index < manifest.count; index++) {
            parts.push(await chunk(index));
            progress(Math.round((index + 1) / manifest.count * 100));
        }
        return new Blob(parts, { type: 'application/zip' });
    }
    return { manifest, file, zip };
}
