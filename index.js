const { default: makeWASocket, useMultiFileAuthState, DisconnectReason } = require('@whiskeysockets/baileys');
const http = require('http');
const pino = require('pino');

// --- 1. سيرفر وهمي لكي لا يغلق Render الخدمة ---
const PORT = process.env.PORT || 3000;
http.createServer((req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/plain' });
    res.end('Tariq Core is Online\n');
}).listen(PORT, '0.0.0.0', () => console.log(`Port ${PORT} Active`));

// --- 2. بناء الوعي الداخلي (العقل المبرمج) ---
class TariqBrain {
    constructor() {
        // الذاكرة المؤقتة (State)
        this.memory = {}; 
        
        // قواعد التفكير (Logic Rules)
        this.rules = [
            { intent: "greeting", keywords: ["مرحبا", "السلام", "هلا", "كيفك"], response: "أهلاً بك. أنا طارق، جاهز لتنفيذ أوامرك." },
            { intent: "identity", keywords: ["مين انت", "شو اسمك", "عرفني"], response: "أنا طارق، نظام وعي داخلي مبرمج لأجل خدمتك." },
            { intent: "math", keywords: ["احسب", "جمعة", "ناقص", "ضرب", "قسمة"], action: "calculate" },
            { intent: "remember", keywords: ["تذكر", "احفظ"], action: "save_memory" },
            { intent: "recall", keywords: ["تتذكر", "شو حكيت"], action: "recall_memory" },
            { intent: "status", keywords: ["حالة", "وضعك", "شغال"], response: "أنا بأفضل حال. جميع أنظمة التفكير تعمل بكفاءة." }
        ];
    }

    // دالة التفكير الأساسية
    think(userId, text) {
        // إزالة كلمة "طارق" من النص
        let cleanText = text.replace(/طارق/g, "").trim();
        
        if (cleanText === "") return "نعم؟ أنا أسمعك.";

        // المرور على القواعد للعثور على تطابق
        for (let rule of this.rules) {
            // التحقق من وجود أي كلمة مفتاحية
            for (let keyword of rule.keywords) {
                if (cleanText.includes(keyword)) {
                    
                    // إذا كان هناك رد ثابت
                    if (rule.response) return rule.response;
                    
                    // إذا كان هناك إجراء (دالة) يجب تنفيذها
                    if (rule.action === "calculate") {
                        return this.calculate(cleanText);
                    }
                    if (rule.action === "save_memory") {
                        this.memory[userId] = cleanText;
                        return "حسناً، لقد خزنت هذه المعلومة في ذاكرتي.";
                    }
                    if (rule.action === "recall_memory") {
                        return this.memory[userId] ? `أنت قلت لي سابقاً: "${this.memory[userId]}"` : "لم تخبرني بشيء لأتذكره بعد.";
                    }
                }
            }
        }
        
        // إذا لم يطابق أي قاعدة
        return "لم أفهم قصدك. جرب تعطيني أمر واضح.";
    }

    // منطق رياضي داخلي (مثال على التفكير)
    calculate(text) {
        // استخراج الأرقام
        const numbers = text.match(/\d+/g);
        if (!numbers || numbers.length < 2) return "أحتاج رقمين لأقوم بالحساب.";
        
        const a = parseInt(numbers[0]);
        const b = parseInt(numbers[1]);
        
        if (text.includes("جمع") || text.includes("+")) return `الناتج هو: ${a + b}`;
        if (text.includes("طرح") || text.includes("-")) return `الناتج هو: ${a - b}`;
        if (text.includes("ضرب") || text.includes("*")) return `الناتج هو: ${a * b}`;
        if (text.includes("قسمة") || text.includes("/")) return b !== 0 ? `الناتج هو: ${a / b}` : "لا يمكن القسمة على صفر.";
        
        return "حدد العملية الحسابية (جمع، طرح، ضرب، قسمة).";
    }
}

const tariqBrain = new TariqBrain();

// --- 3. الاتصال بواتساب ---
async function startTariq() {
    const { state, saveCreds } = await useMultiFileAuthState('tariq_session');
    const sock = makeWASocket({
        logger: pino({ level: 'silent' }),
        printQRInTerminal: true,
        auth: state,
    });

    sock.ev.on('creds.update', saveCreds);

    sock.ev.on('connection.update', (update) => {
        const { connection, lastDisconnect } = update;
        if (connection === 'close') {
            const shouldReconnect = (lastDisconnect.error)?.output?.statusCode !== DisconnectReason.loggedOut;
            if (shouldReconnect) startTariq();
        } else if (connection === 'open') {
            console.log('طارق جاهز للعمل!');
        }
    });

    sock.ev.on('messages.upsert', async m => {
        const msg = m.messages[0];
        if (!msg.message || msg.key.fromMe) return;

        const sender = msg.key.remoteJid;
        const text = msg.message.conversation || msg.message.extendedTextMessage?.text || "";

        // شرط الاستدعاء: لا يعمل إلا إذا ناديته "طارق"
        if (text.includes("طارق")) {
            // إرسال النص إلى العقل ليفكر ويرد
            const reply = tariqBrain.think(sender, text);
            await sock.sendMessage(sender, { text: reply }, { quoted: msg });
        }
    });
}

startTariq();
