import { openArchive } from './archive.js?v=guided1';

const gate = document.getElementById('gate');
const reader = document.getElementById('reader');
const frame = document.getElementById('document');
const password = document.getElementById('password');
const unlockStatus = document.getElementById('unlock-status');
const status = document.getElementById('reader-status');
const downloadPackage = document.getElementById('download-package');
let archive;
let documentUrl;
let navigation = 0;

function feedback(message) {
    status.textContent = message;
    status.hidden = !message;
}

// The two-part reader has one entry. Ignore outdated assignment URLs and
// keep the current session unlocked when a reviewer returns to the picker.
async function showStudy() {
    const session = archive;
    const request = ++navigation;
    feedback('Opening review…');
    try {
        const entry = await session.file(session.manifest.entry);
        if (request !== navigation || session !== archive) return;
        if (entry.type !== 'text/html') throw new Error('The review document is missing.');
        const previous = documentUrl;
        documentUrl = URL.createObjectURL(entry);
        frame.onload = () => {
            if (previous) URL.revokeObjectURL(previous);
            if (request === navigation && session === archive) feedback('');
        };
        frame.src = documentUrl;
    } catch (error) {
        if (request === navigation && session === archive) feedback(error.message);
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
        history.replaceState(null, '', location.pathname);
        await showStudy();
    } catch (error) {
        unlockStatus.textContent = error.message;
        password.select();
    } finally {
        button.disabled = false;
    }
});

document.getElementById('overview').addEventListener('click', showStudy);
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
});
