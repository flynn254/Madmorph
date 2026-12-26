const assert = require('node:assert/strict');
const axios = require('axios');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const { formatReplyContent, formatReplyText } = require('../lib/replyFormat');
const {
    listNumberSessionDirs,
    listExpiredPairingSessionDirs,
    listPersistedSessionDirs,
    removeSessionDirectory,
    createPairingRateLimiter
} = require('../lib/pairingSessions');
const { createMessageDeduper } = require('../lib/messageDeduper');
const tagAllCommand = require('../commands/tagall');
const { findCategory, renderCategory } = require('../commands/menu');
const { removeLinkSender } = require('../lib/antilink');
const { topMembers } = require('../commands/topmembers');
const media = require('../lib/media');
const { routeFeature } = require('../lib/router');
const { systemCommand } = require('../commands/system');
const {
    getDisabledCommands,
    getMessageCommandName,
    isSessionCommandEnabled,
    updateSessionCommands
} = require('../lib/sessionCommands');

test('removes decorative frames and dividers from replies', () => {
    const text = '╭────────────╮\n│ ⚡ Status  │\n╰────────────╯\n\n\nOnline\n────────────';
    assert.equal(formatReplyText(text), '⚡ Status\n\nOnline');
    assert.equal(formatReplyText('+----------+\n| Ready    |\n+----------+'), 'Ready');
});

test('leaves the menu frame untouched and formats captions without mutating input', () => {
    const menu = '╭━━━╮\nCOMMAND CENTER · SYSTEM ONLINE\n╰━━━╯';
    assert.equal(formatReplyText(menu), menu);

    const content = { caption: '╭────╮\n│ Sticker │\n╰────╯', sticker: Buffer.from('sticker') };
    const formatted = formatReplyContent(content);
    assert.equal(formatted.caption, 'Sticker');
    assert.equal(content.caption, '╭────╮\n│ Sticker │\n╰────╯');
    assert.equal(formatted.sticker, content.sticker);
});

test('deduplicates within a session while allowing independent sessions to reply', () => {
    const shouldProcess = createMessageDeduper({ ttlMs: 1000, maxEntries: 3 });
    assert.equal(shouldProcess('device-1', 'group@g.us', 'message-1', 10), true);
    assert.equal(shouldProcess('device-1', 'group@g.us', 'message-1', 20), false);
    assert.equal(shouldProcess('device-2', 'group@g.us', 'message-1', 20), true);
    assert.equal(shouldProcess('device-2', 'other@g.us', 'message-1', 20), true);
    assert.equal(shouldProcess('device-1', 'group@g.us', 'message-1', 1020), true);
});

test('finds legacy and nested sessions, and identifies stale unregistered pairings', t => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'code-breaker-sessions-'));
    t.after(() => fs.rmSync(root, { recursive: true, force: true }));

    const accountDir = path.join(root, '254794648028');
    const legacyDir = accountDir;
    const firstDevice = path.join(accountDir, 'device-one');
    const secondDevice = path.join(accountDir, 'device-two');
    const expiredDevice = path.join(accountDir, 'device-expired');
    for (const dir of [legacyDir, firstDevice, secondDevice]) {
        fs.mkdirSync(dir, { recursive: true });
        fs.writeFileSync(path.join(dir, 'creds.json'), JSON.stringify({ registered: true }));
    }
    fs.mkdirSync(expiredDevice, { recursive: true });
    const expiredCreds = path.join(expiredDevice, 'creds.json');
    fs.writeFileSync(expiredCreds, JSON.stringify({ registered: false }));
    fs.utimesSync(expiredCreds, new Date(0), new Date(0));
    fs.mkdirSync(path.join(root, 'unrelated-directory'));

    assert.deepEqual(listNumberSessionDirs(root, '254794648028'), [legacyDir, expiredDevice, firstDevice, secondDevice]);
    assert.deepEqual(listExpiredPairingSessionDirs(root, '254794648028', 60_000, 60_000), [expiredDevice]);
    assert.deepEqual(listPersistedSessionDirs(root), [legacyDir, expiredDevice, firstDevice, secondDevice]);
    assert.throws(() => removeSessionDirectory(root, root), /Refusing to remove the sessions root/);

    removeSessionDirectory(root, legacyDir);
    assert.equal(fs.existsSync(path.join(legacyDir, 'creds.json')), false);
    assert.equal(fs.existsSync(path.join(firstDevice, 'creds.json')), true);
});

test('limits repeated pairing attempts per number without blocking after the window', () => {
    const allowAttempt = createPairingRateLimiter({ limit: 2, windowMs: 1000 });
    assert.equal(allowAttempt('2547', 10), true);
    assert.equal(allowAttempt('2547', 20), true);
    assert.equal(allowAttempt('2547', 30), false);
    assert.equal(allowAttempt('2548', 30), true);
    assert.equal(allowAttempt('2547', 1010), true);
});

test('requests pairing codes from this bot and displays its device slot', async t => {
    const originalPost = axios.post;
    const originalPort = process.env.PORT;
    const sent = [];
    t.after(() => {
        axios.post = originalPost;
        if (originalPort === undefined) delete process.env.PORT;
        else process.env.PORT = originalPort;
    });

    process.env.PORT = '43123';
    axios.post = async (url, body) => {
        assert.equal(url, 'http://127.0.0.1:43123/api/pair');
        assert.deepEqual(body, { number: '254712345678' });
        return { data: { code: 'ABCD-EFGH', deviceNumber: 2 } };
    };

    const handled = await routeFeature({
        sock: { sendMessage: async (...args) => sent.push(args) },
        chatId: 'chat@s.whatsapp.net',
        message: {},
        rawText: '.pair 254 712 345 678',
        userMessage: '.pair 254 712 345 678'
    });

    assert.equal(handled, true);
    assert.match(sent[0][1].text, /Generating a pairing code/);
    assert.equal(sent[1][1].text, 'Your pairing code for device 2: ABCD-EFGH');
});

test('stores command access independently for each linked device session', t => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'code-breaker-command-access-'));
    t.after(() => fs.rmSync(root, { recursive: true, force: true }));
    const firstSession = path.join(root, 'device-1');
    const secondSession = path.join(root, 'device-2');
    const knownCommands = ['kick', 'ping', 'menu', 'help'];

    updateSessionCommands(firstSession, 'disable', ['kick', 'remove'], knownCommands);
    updateSessionCommands(secondSession, 'disable', ['ping'], knownCommands);

    assert.deepEqual(getDisabledCommands(firstSession), ['kick']);
    assert.deepEqual(getDisabledCommands(secondSession), ['ping']);
    assert.equal(isSessionCommandEnabled(firstSession, 'kick'), false);
    assert.equal(isSessionCommandEnabled(firstSession, 'remove'), false);
    assert.equal(isSessionCommandEnabled(firstSession, 'menu'), true);
    assert.equal(isSessionCommandEnabled(secondSession, 'kick'), true);
    assert.equal(isSessionCommandEnabled(secondSession, 'ping'), false);
    assert.throws(
        () => updateSessionCommands(firstSession, 'disable', ['menu'], knownCommands),
        /Unknown or protected command/
    );

    updateSessionCommands(firstSession, 'enable', ['remove'], knownCommands);
    assert.equal(isSessionCommandEnabled(firstSession, 'kick'), true);
});

test('recognizes per-session settings commands with configured prefixes', () => {
    const message = { message: { conversation: '!sessioncmd device-2 disable kick' } };
    assert.equal(getMessageCommandName(message, '!'), 'sessioncmd');
});

test('renders menu categories in the requested compact command-tree style', () => {
    const adminMenu = renderCategory(findCategory('admin'));

    assert.match(adminMenu, /╭━━⟦  `ADMIN-CMDS` ⟧/);
    assert.match(adminMenu, /> ├⊷ ban/);
    assert.match(adminMenu, /> ╰⊷ groupstatus/);
});

test('allows an admin to use tagall when the bot is not an admin', async () => {
    const sent = [];
    const sock = {
        user: { id: 'bot@s.whatsapp.net' },
        groupMetadata: async () => ({
            participants: [
                { id: 'admin@s.whatsapp.net', admin: 'admin' },
                { id: 'bot@s.whatsapp.net' }
            ]
        }),
        sendMessage: async (...args) => sent.push(args)
    };

    await tagAllCommand(sock, 'group@g.us', 'admin@s.whatsapp.net', { key: { id: 'command' } });

    assert.equal(sent.length, 1);
    assert.deepEqual(sent[0][1].mentions, ['admin@s.whatsapp.net', 'bot@s.whatsapp.net']);
    assert.match(sent[0][1].text, /@admin/);
    assert.doesNotMatch(sent[0][1].text, /make the bot an admin/i);
});

test('keeps link-removal notice concise and sends its sticker before removing the member', async () => {
    const events = [];
    const sender = 'member@s.whatsapp.net';
    const message = { key: { remoteJid: 'group@g.us', id: 'link' } };
    const sock = {
        sendMessage: async (chatId, payload) => {
            if (payload.delete) {
                events.push('delete');
            } else if (payload.text) {
                events.push('notice');
                assert.equal(payload.text, '@member is being removed for sending links.');
                assert.deepEqual(payload.mentions, [sender]);
                assert.equal(payload.contextInfo, undefined);
            } else if (payload.sticker) {
                events.push('sticker');
            }
        },
        groupParticipantsUpdate: async () => {
            events.push('remove');
            return [{ jid: sender, status: '200' }];
        }
    };

    assert.equal(await removeLinkSender(sock, 'group@g.us', sender, message, 'sending links'), true);
    assert.deepEqual(events, ['delete', 'notice', 'sticker', 'remove']);
});

test('waits for the topmembers response to be sent', async () => {
    let responseSent = false;
    const sock = {
        sendMessage: async () => {
            await new Promise(resolve => setTimeout(resolve, 5));
            responseSent = true;
        }
    };

    await topMembers(sock, 'private@s.whatsapp.net', false);
    assert.equal(responseSent, true);
});

test('converts audio to video with the packaged poster image', async t => {
    const baileysPath = require.resolve('@whiskeysockets/baileys');
    const baileysModule = require.cache[baileysPath];
    const originalBaileysExports = baileysModule.exports;
    const originalToAudio = media.toAudio;
    const originalImageAudioToVideo = media.imageAudioToVideo;
    const originalFormatVideo = media.formatVideo;
    let posterBuffer;
    let audioBuffer;
    const sent = [];
    t.after(() => {
        baileysModule.exports = originalBaileysExports;
        media.toAudio = originalToAudio;
        media.imageAudioToVideo = originalImageAudioToVideo;
        media.formatVideo = originalFormatVideo;
    });

    baileysModule.exports = {
        ...originalBaileysExports,
        downloadContentFromMessage: async function* (_audioMessage, type) {
        assert.equal(type, 'audio');
        yield Buffer.from('audio bytes');
        }
    };
    media.toAudio = async buffer => {
        assert.equal(buffer.toString(), 'audio bytes');
        return Buffer.from('mp3 bytes');
    };
    media.imageAudioToVideo = async (image, audio) => {
        posterBuffer = image;
        audioBuffer = audio;
        return Buffer.from('mp4 bytes');
    };
    media.formatVideo = async () => {
        throw new Error('audio should use a poster instead of video re-encoding');
    };

    const message = {
        key: { remoteJid: 'chat@s.whatsapp.net', id: 'audio' },
        message: { audioMessage: {} }
    };
    const handled = await systemCommand(
        { sendMessage: async (...args) => sent.push(args) },
        message.key.remoteJid,
        'sender@s.whatsapp.net',
        message,
        '.tovid',
        '.tovid',
        {}
    );

    assert.equal(handled, true);
    assert.ok(posterBuffer.length > 0);
    assert.equal(audioBuffer.toString(), 'mp3 bytes');
    assert.equal(sent[0][1].video.toString(), 'mp4 bytes');
});

test('sends animated sticker conversions as MP4 video, not GIF bytes', async t => {
    const baileysModule = require.cache[require.resolve('@whiskeysockets/baileys')];
    const originalBaileysExports = baileysModule.exports;
    const originalStickerToImage = media.stickerToImage;
    const originalFormatVideo = media.formatVideo;
    const sent = [];
    t.after(() => {
        baileysModule.exports = originalBaileysExports;
        media.stickerToImage = originalStickerToImage;
        media.formatVideo = originalFormatVideo;
    });

    baileysModule.exports = {
        ...originalBaileysExports,
        downloadContentFromMessage: async function* (_stickerMessage, type) {
            assert.equal(type, 'sticker');
            yield Buffer.from('webp bytes');
        }
    };
    media.stickerToImage = async buffer => {
        assert.equal(buffer.toString(), 'webp bytes');
        return Buffer.from('GIF89a');
    };
    media.formatVideo = async (gif, width) => {
        assert.equal(gif.toString(), 'GIF89a');
        assert.equal(width, 480);
        return Buffer.from('mp4 bytes');
    };

    const message = {
        key: { remoteJid: 'chat@s.whatsapp.net', id: 'sticker' },
        message: { stickerMessage: {} }
    };
    await systemCommand(
        { sendMessage: async (...args) => sent.push(args) },
        message.key.remoteJid,
        'sender@s.whatsapp.net',
        message,
        '.toimg',
        '.toimg',
        {}
    );

    assert.equal(sent[0][1].video.toString(), 'mp4 bytes');
    assert.equal(sent[0][1].mimetype, 'video/mp4');
    assert.equal(sent[0][1].gifPlayback, true);
    assert.equal(sent[0][1].image, undefined);
});
