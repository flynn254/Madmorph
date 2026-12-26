/**
 * 𓈆 𝟎% CᎾᎠᎬ BᏒᎬᎪᏦᎬᏒ · Feature router
 * Dispatches the extra command packs (sticker commands, protection, system/owner, media, utilities).
 * Returns true when a command was handled.
 */
const { stickerCmdCommand } = require('../commands/stickercmd');
const { protectionCommand } = require('../commands/protection');
const { systemCommand } = require('../commands/system');
const pairCommand = require('../commands/pair');

async function routeFeature(ctx) {
    const { sock, chatId, senderId, message, rawText, userMessage } = ctx;
    if (!userMessage.startsWith('.')) return false;

    try {
        if (/^\.pair(?:\s|$)/.test(userMessage)) {
            const query = rawText.trim().split(/\s+/).slice(1).join(' ');
            await pairCommand(sock, chatId, message, query);
            return true;
        }
        if (await stickerCmdCommand(sock, chatId, senderId, message, rawText, ctx.owner)) return true;
        if (await protectionCommand(sock, chatId, senderId, message, userMessage, rawText, ctx.isGroup, ctx.owner)) return true;
        if (await systemCommand(sock, chatId, senderId, message, rawText, userMessage, ctx)) return true;
    } catch (err) {
        console.error('[router]', err);
    }
    return false;
}

module.exports = { routeFeature };
