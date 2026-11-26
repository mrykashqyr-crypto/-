// 1. السيرفر الوهمي (أول سطر عشان Render ما يطفي الخدمة)
require('http').createServer((q, s) => s.end('ok')).listen(process.env.PORT || 3000);

// 2. المكتبات
const { default: makeWASocket, useMultiFileAuthState } = require('@whiskeysockets/baileys');
const { GoogleGenerativeAI } = require('@google/generative-ai');
const pino = require('pino');

// 3. إعداد Gemini
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });

async function start() {
    const { state, saveCreds } = await useMultiFileAuthState('session');
    const sock = makeWASocket({ logger: pino({ level: 'silent' }), auth: state, printQRInTerminal: false });

    // 4. كود الربط (إذا لم تكن الجلسة محفوظة)
    if (!sock.authState.creds.registered) {
        const phone = process.env.PHONE_NUMBER;
        setTimeout(async () => {
            const code = await sock.requestPairingCode(phone);
            console.log(`\n=== كود الربط: ${code} ===\n`);
        }, 3000);
    }

    sock.ev.on('creds.update', saveCreds);

    // 5. استقبال الرسائل
    sock.ev.on('messages.upsert', async (m) => {
        const msg = m.messages[0];
        if (!msg.message || msg.key.fromMe) return;

        const text = msg.message.conversation || msg.message.extendedTextMessage?.text || "";
        if (text.includes("طارق")) {
            const prompt = text.replace(/طارق/g, "").trim() || "نعم؟";
            const result = await model.generateContent(prompt);
            await sock.sendMessage(msg.key.remoteJid, { text: result.response.text() }, { quoted: msg });
        }
    });

    // 6. إعادة الاتصال التلقائي
    sock.ev.on('connection.update', (u) => {
        if (u.connection === 'close' && u.lastDisconnect?.error?.output?.statusCode !== 401) start();
    });
}

start();
