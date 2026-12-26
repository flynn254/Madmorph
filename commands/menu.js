/**
 * 𓈆 𝟎% CᎾᎠᎬ BᏒᎬᎪᏦᎬᏒ · Neon command center (vertical command list)
 *   .menu              → full menu
 *   .menu <category>   → single category   (e.g. .menu admin)
 *   .menu all          → every command name in one block
 */
const fs = require('fs');
const path = require('path');
const sharp = require('sharp');
const settings = require('../settings');
const { channelInfo, BRAND } = require('../lib/ui');
const { getPrefix } = require('../lib/prefix');
const { runtime } = require('../lib/media');

const CATEGORIES = [
    { key: 'general', aliases: ['general', 'main', 'core'], emoji: '💬', title: 'GENERAL', cmds: [
        'menu', 'help', 'pair', 'sessioncmd', 'alive', 'ping', 'owner', 'dev', 'about', 'runtime', 'sys', 'channel', 'support', 'repo', 'bot', 'list', 'github',
        'fancy', 'encode', 'decode', 'binary', 'jid', 'url', 'ss', 'tts', 'trt', 'vv', 'vv2', 'quote', 'joke', 'fact',
        'weather', 'news', 'lyrics', '8ball', 'trt', 'ss', 'ssweb', 'screenshot'
    ] },
    { key: 'admin', aliases: ['admin', 'group', 'mod', 'moderation'], emoji: '🛡️', title: 'ADMIN', cmds: [
        'ban', 'unban', 'kick', 'remove', 'promote', 'demote', 'mute', 'unmute', 'warn', 'warnings', 'warnlist', 'resetwarn',
        'delete', 'del', 'tag', 'tagall', 'tagnotadmin', 'hidetag', 'admins', 'listadmin', 'clear', 'groupinfo', 'staff', 'topmembers', 'resetlink',
        'setgname', 'setgdesc', 'setgpp', 'groupstatus'
    ] },
    { key: 'protect', aliases: ['protect', 'protection', 'security', 'anti'], emoji: '🔰', title: 'PROTECTION', cmds: [
        'antilink', 'antibadword', 'antitag', 'antisticker', 'antistatus',
        'antistatuspost', 'antipromote', 'antidemote', 'antispam', 'antispamlimit', 'antispamaction', 'antispamstatus',
        'antidelete', 'anticall', 'antibot', 'pmblocker', 'welcome', 'goodbye', 'chatbot', 'protect'
    ] },
    { key: 'owner', aliases: ['owner', 'system', 'bot', 'settings'], emoji: '👑', title: 'OWNER', cmds: [
        'mode', 'settings', 'setprefix', 'autoread', 'autotyping', 'autoreact', 'autostatus', 'autobio', 'autoblock',
        'addblock', 'delblock', 'blocklist', 'autogreet', 'setgreet', 'presence', 'bluetick', 'sudo', 'setpp',
        'mention', 'setmention', 'notes', 'getsession', 'setsession', 'cleartmp', 'clearsession', 'restart', 'update', 'expiry'
    ] },
    { key: 'sticker', aliases: ['sticker', 'stk', 'image', 'img', 'media'], emoji: '🎨', title: 'STICKER', cmds: [
        'sticker', 's', 'attp', 'take', 'tg', 'tgsticker', 'telesticker', 'crop', 'simage', 'toimg', 'tovn', 'toaudio', 'tovid',
        'emojimix', 'emix', 'removebg', 'remini', 'blur', 'upscale', 'meme', 'setcmd', 'stickercmds', 'delcmd', 'clearcmds', 'stickercmd'
    ] },
    { key: 'download', aliases: ['download', 'dl', 'downloader'], emoji: '📥', title: 'DOWNLOAD', cmds: [
        'play', 'song', 'music', 'mp3', 'video', 'ytmp3', 'ytmp4', 'spotify', 'instagram', 'insta', 'facebook', 'fb', 'tiktok', 'twitter', 'x', 'xdl', 'twdl', 'igs', 'gif', 'music', 'mp3'
    ] },
    { key: 'ai', aliases: ['ai', 'gpt', 'chat', 'smart'], emoji: '🤖', title: 'AI', cmds: [
        'ai', 'gpt', 'gemini', 'imagine', 'flux', 'sora', 'dalle'
    ] },
    { key: 'textmaker', aliases: ['textmaker', 'logo', 'text', 'maker'], emoji: '🔤', title: 'TEXTMAKER', cmds: [
        'metallic', 'ice', 'snow', 'impressive', 'matrix', 'light', 'neon', 'devil', 'purple', 'thunder', 'leaves',
        '1917', 'arena', 'hacker', 'sand', 'blackpink', 'glitch', 'fire'
    ] },
    { key: 'games', aliases: ['games', 'game'], emoji: '🎮', title: 'GAMES', cmds: [
        'tictactoe', 'hangman', 'guess', 'trivia', 'answer', 'truth', 'dare'
    ] },
    { key: 'fun', aliases: ['fun', 'social', 'ship'], emoji: '🎉', title: 'FUN', cmds: [
        'compliment', 'insult', 'flirt', 'shayari', 'shayri', 'roseday', 'goodnight', 'character', 'ship', 'simp', 'wasted', 'stupid'
    ] },
    { key: 'anime', aliases: ['anime', 'waifu', 'reaction'], emoji: '🌸', title: 'ANIME', cmds: [
        'hug', 'kiss', 'pat', 'cry', 'poke', 'nom', 'wink', 'facepalm', 'pies'
    ] },
    { key: 'misc', aliases: ['misc', 'extra', 'miscellaneous'], emoji: '🧩', title: 'MISC', cmds: [
        'heart', 'horny', 'circle', 'lgbt', 'lolice', 'namecard', 'oogway', 'tweet', 'ytcomment', 'comrade', 'glass',
        'jail', 'passed', 'triggered', 'its-so-stupid'
    ] },
    { key: 'dev', aliases: ['dev', 'developer', 'github', 'git', 'code'], emoji: '💻', title: 'DEVELOPER', cmds: [
        'github', 'script', 'sc', 'git'
    ] }
];

const ALL_COMMANDS = [...new Set(CATEGORIES.flatMap(c => c.cmds))];

function findCategory(name) {
    if (!name) return null;
    const n = String(name).toLowerCase().trim().replace(/^\./, '');
    return CATEGORIES.find(c => c.key === n || c.aliases.includes(n)) || null;
}

function uptime() {
    return runtime(process.uptime());
}

function mode() {
    try {
        const d = JSON.parse(fs.readFileSync('./data/messageCount.json', 'utf8'));
        return d.isPublic ? 'PUBLIC' : 'PRIVATE';
    } catch (_) {
        return String(settings.commandMode || 'public').toUpperCase();
    }
}

function header(prefix, message) {
    const sentAt = Number(message?.messageTimestamp);
    const latency = Number.isFinite(sentAt) && sentAt > 0
        ? `${Math.max(0, Date.now() - sentAt * 1000)} ms`
        : 'N/A';
    const currentMode = mode();
    const modeLabel = currentMode[0] + currentMode.slice(1).toLowerCase();
    const owner = String(settings.botOwner || 'Owner').trim();
    return `╭━━━━❲〘  ${BRAND.name} 〙❳━━━
> ╭━━━❪ 𝐌𝐄𝐍𝐔 ❫━━━─
> ┃ *Prefix:* [ ${prefix || 'none'} ]
> ┃ *Mode:* ${currentMode === 'PUBLIC' ? '🌐' : '🔒'} ${modeLabel}
> ┃ *Platform:* Baileys v7
> ┃ *Menustyle:* 2
> ┃ *Latency:* ${latency}
> ┃ *Uptime:* ${uptime()}
> ┃ *Version:* v${settings.version}
> ┃ *Commands:* ${ALL_COMMANDS.length}
> ┃ *Owner:* ${owner}
> ╰━
╰━━━━━━━❮ ◈ ❯━━━━━━`;
}

function renderCategory(c) {
    const rows = c.cmds.map((name, index) => `> ${index === c.cmds.length - 1 ? '╰' : '├'}⊷ ${name}`);
    return `\n╭━━⟦  \`${c.title}-CMDS\` ⟧\n> ╭━\n${rows.join('\n')}\n> ╰━\n╰━━`;
}

function footer(prefix) {
    const categories = CATEGORIES.map(c => `${c.emoji} ${c.key}`);
    const rows = categories.map((category, index) => `> ${index === categories.length - 1 ? '╰' : '├'}⊷ ${category}`);
    return `\n\n╭━━⟦  \`MENU-NAVIGATION\` ⟧\n> ╭━\n${rows.join('\n')}\n> ╰━\n╰━━\n\n> ${prefix || '.'}menu <category>\n> ${prefix || '.'}menu all\n> ${ALL_COMMANDS.length} unique commands · © ${BRAND.name}`;
}

async function helpCommand(sock, chatId, message, category) {
    try {
        const prefix = getPrefix();
        const name = String(category || '').toLowerCase().trim().replace(/^\./, '');

        let body;
        if (name === 'all') {
            body = `${header(prefix, message)}\n\n${CATEGORIES.map(c => renderCategory(c)).join('\n')}${footer(prefix)}`;
        } else {
            const cat = findCategory(name);
            if (cat) {
                body = `${header(prefix, message)}\n${renderCategory(cat)}${footer(prefix)}`;
            } else {
                body = `${header(prefix, message)}\n\n${CATEGORIES.map(c => renderCategory(c)).join('\n')}${footer(prefix)}`;
            }
        }

        const imagePath = path.join(__dirname, '../assets/menu-photo.svg');
        if (fs.existsSync(imagePath)) {
            try {
                await sock.sendMessage(chatId, {
                    image: await sharp(fs.readFileSync(imagePath)).png().toBuffer(),
                    caption: `⚡ ${BRAND.name}`,
                    ...channelInfo
                }, { quoted: message });
            } catch (imageError) {
                console.error('[menu image]', imageError);
            }
        }
        await sock.sendMessage(chatId, { text: body, ...channelInfo }, { quoted: message });
    } catch (err) {
        console.error('[menu]', err);
        await sock.sendMessage(chatId, { text: '❌ Failed to load the menu. Try again.', ...channelInfo });
    }
}

module.exports = helpCommand;
module.exports.CATEGORIES = CATEGORIES;
module.exports.ALL_COMMANDS = ALL_COMMANDS;
module.exports.findCategory = findCategory;
module.exports.renderCategory = renderCategory;
