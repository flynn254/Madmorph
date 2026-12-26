const axios = require('axios');

async function pairCommand(sock, chatId, message, q) {
    try {
        if (!q) {
            return await sock.sendMessage(chatId, {
                text: "Please provide valid WhatsApp number\nExample: .pair 91702395XXXX"
            });
        }

        const numbers = q.split(',')
            .map((v) => v.replace(/[^0-9]/g, ''))
            .filter((v) => v.length >= 8 && v.length <= 15);

        if (numbers.length === 0) {
            return await sock.sendMessage(chatId, {
                text: "Invalid number❌️ Please use the correct format!"
            });
        }

        for (const number of numbers) {
            await sock.sendMessage(chatId, {
                text: "Generating a pairing code for this bot..."
            });

            try {
                const port = Number(process.env.PORT || process.env.SERVER_PORT) || 20367;
                const response = await axios.post(`http://127.0.0.1:${port}/api/pair`, { number }, { timeout: 90_000 });
                if (response.data && response.data.code) {
                    await sock.sendMessage(chatId, {
                        text: `Your pairing code for device ${response.data.deviceNumber}: ${response.data.code}`
                    });
                } else {
                    throw new Error('Pairing service did not return a code.');
                }
            } catch (apiError) {
                console.error('[pair command]', apiError.message);
                const errorMessage = apiError.response?.data?.error
                    || 'Failed to generate a pairing code. Please try again later.';
                await sock.sendMessage(chatId, {
                    text: errorMessage
                });
            }
        }
    } catch (error) {
        console.error(error);
        await sock.sendMessage(chatId, {
            text: "An error occurred. Please try again later."
        });
    }
}

module.exports = pairCommand; 