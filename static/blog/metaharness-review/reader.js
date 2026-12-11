import { openArchive } from './archive.js';

const gate = document.getElementById('gate');
const reader = document.getElementById('reader');
const frame = document.getElementById('document');
const password = document.getElementById('password');
const unlockStatus = document.getElementById('unlock-status');
const status = document.getElementById('reader-status');
const fileName = document.getElementById('file-name');
const downloadFile = document.getElementById('download-file');
const downloadPackage = document.getElementById('download-package');
let archive;
let currentPath;
let currentBlob;
let documentUrl;
let navigation = 0;

function feedback(message) {
    status.textContent = message;
    status.hidden = !message;
}

function escapeHtml(value) {
    const element = document.createElement('span');
    element.textContent = value;
    return element.innerHTML.replaceAll('"', '&quot;');
}

// Relative links inside the original documents open another encrypted archive entry.
// The supplied documents retain their scripts, styles, annotations, and downloads.
function linkBridge(path, parentOrigin) {
    if (parent === window) return;
    document.addEventListener('click', event => {
        const link = event.target.closest('a[href]');
        if (!link) return;
        const href = link.getAttribute('href');
        if (!href || href.startsWith('#')) return;
        const url = new URL(href, 'https://review.invalid/' + path);
        if (url.origin !== 'https://review.invalid') return;
        event.preventDefault();
        parent.postMessage({ type: 'review-open', path: decodeURIComponent(url.pathname.slice(1)), hash: url.hash }, parentOrigin);
    }, true);
    addEventListener('load', () => {
        const id = decodeURIComponent(location.hash.slice(1));
        if (id) document.getElementById(id)?.scrollIntoView();
    });
}

function displayHtml(html, path, hash) {
    const bridge = '(' + linkBridge.toString() + ')(' + JSON.stringify(path) + ',' + JSON.stringify(location.origin) + ');';
    const head = '<meta name="robots" content="noindex,nofollow,noarchive"><meta name="referrer" content="no-referrer">' +
        '<script>' + bridge.replaceAll('</script', '<\\/script') + '</script>';
    const document = html.replace(/<head[^>]*>/i, match => match + head);
    displayBlob(new Blob([document], { type: 'text/html' }), hash);
}

function displayBlob(blob, hash = '') {
    const previous = documentUrl;
    documentUrl = URL.createObjectURL(blob);
    frame.onload = () => { if (previous) URL.revokeObjectURL(previous); };
    frame.src = documentUrl + hash;
}

function directoryHtml(path) {
    const children = new Set();
    for (const name of Object.keys(archive.manifest.files)) {
        if (!name.startsWith(path)) continue;
        const suffix = name.slice(path.length);
        const slash = suffix.indexOf('/');
        children.add(slash < 0 ? suffix : suffix.slice(0, slash + 1));
    }
    if (!children.size) throw new Error('This folder is not included in the review package.');
    const links = [...children].sort().map(name => '<li><a href="' + escapeHtml(name) + '">' + escapeHtml(name) + '</a></li>').join('');
    return '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Review files</title>' +
        '<style>body{font:18px Georgia,serif;line-height:1.7;padding:2rem;color:#1b1e23;background:#fdfdfb}a{color:#4b2e83}li{overflow-wrap:anywhere}</style></head><body>' +
        '<a href="../">Parent folder</a><h1>' + escapeHtml(path.replace(/^MetaHarness\//, '') || 'Review files') + '</h1><ul>' + links + '</ul></body></html>';
}

async function navigate(path, hash = '', push = true) {
    const request = ++navigation;
    const session = archive;
    feedback('Opening review…');
    downloadFile.disabled = true;
    try {
        // Supplement documents in the supplied ZIP link to the shared Sources folder.
        const shared = path.replace(/^MetaHarness\/Supplement\/Sources\//, 'MetaHarness/Sources/');
        if (!session.manifest.files[path] && session.manifest.files[shared]) path = shared;
        let blob;
        let html;
        if (path.endsWith('/')) {
            html = directoryHtml(path);
        } else {
            blob = await session.file(path);
            if (blob.type === 'text/html') html = await blob.text();
            else if (blob.type.startsWith('text/') || blob.type === 'application/json') {
                html = '<!doctype html><html><head><meta charset="utf-8"><title>Review source</title>' +
                    '<style>body{margin:1.5rem}pre{white-space:pre-wrap;overflow-wrap:anywhere;font:14px/1.6 monospace}</style></head><body><pre>' +
                    escapeHtml(await blob.text()) + '</pre></body></html>';
            }
        }
        if (request !== navigation || archive !== session) return;
        currentPath = path;
        currentBlob = blob;
        if (html !== undefined) displayHtml(html, path, hash);
        else displayBlob(blob, hash);
        fileName.textContent = path.endsWith('Annotate.html') ? 'Your assignment' : 'Rubric index';
        downloadFile.disabled = !blob;
        const url = new URL(location.href);
        if (path === session.manifest.entry) url.search = '';
        else url.search = new URLSearchParams({ file: path }).toString();
        url.hash = hash;
        if (push) history.pushState(null, '', url);
        feedback('');
    } catch (error) {
        if (request === navigation && archive === session) feedback(error.message);
    }
}

function save(blob, name) {
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.href = url;
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
}

document.getElementById('unlock').addEventListener('submit', async event => {
    event.preventDefault();
    const button = document.getElementById('unlock-button');
    button.disabled = true;
    unlockStatus.textContent = 'Unlocking…';
    try {
        archive = await openArchive(password.value);
        password.value = '';
        gate.hidden = true;
        reader.hidden = false;
        unlockStatus.textContent = '';
        await navigate(new URLSearchParams(location.search).get('file') || archive.manifest.entry, location.hash, false);
    } catch (error) {
        unlockStatus.textContent = error.message;
        password.select();
    } finally {
        button.disabled = false;
    }
});

document.getElementById('overview').addEventListener('click', () => navigate(archive.manifest.entry));
downloadFile.addEventListener('click', () => save(currentBlob, currentPath.split('/').pop()));
downloadPackage.addEventListener('click', async () => {
    const session = archive;
    downloadPackage.disabled = true;
    try {
        const zip = await session.zip(percent => { if (archive === session) feedback('Preparing ZIP download… ' + percent + '%'); });
        if (archive !== session) return;
        save(zip, session.manifest.archive.name);
        feedback('ZIP download ready.');
    } catch (error) {
        if (archive === session) feedback(error.message);
    } finally {
        downloadPackage.disabled = false;
    }
});

document.getElementById('lock').addEventListener('click', () => {
    navigation++;
    archive = undefined;
    currentBlob = undefined;
    frame.src = 'about:blank';
    if (documentUrl) URL.revokeObjectURL(documentUrl);
    documentUrl = undefined;
    reader.hidden = true;
    gate.hidden = false;
    feedback('');
    history.replaceState(null, '', location.pathname);
    password.focus();
});

addEventListener('message', event => {
    if (archive && event.source === frame.contentWindow && event.origin === location.origin &&
        event.data?.type === 'review-page-image') {
        const {path, ticket} = event.data;
        const sender = event.source;
        const session = archive;
        if (typeof path !== 'string' || typeof ticket !== 'string' ||
            !/^MetaHarness\/Readings\/[0-9a-f]{18}\/p[0-9]{3}\.webp$/.test(path)) return;
        session.file(path).then(image => {
            if (archive === session) sender.postMessage({ticket, image}, location.origin);
        }).catch(() => sender.postMessage({ticket, error: 'Page unavailable'}, location.origin));
        return;
    }
    if (archive && event.source === frame.contentWindow && event.origin === location.origin &&
        event.data?.type === 'review-open' && typeof event.data.path === 'string') {
        navigate(event.data.path, event.data.hash || '');
    }
});
addEventListener('popstate', () => {
    if (archive) navigate(new URLSearchParams(location.search).get('file') || archive.manifest.entry, location.hash, false);
});
