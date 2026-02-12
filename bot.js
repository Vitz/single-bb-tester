const { chromium } = require('playwright');
const crypto = require('crypto');
const os = require('os');

const BBB_URL = process.env.BBB_URL;
const BBB_SECRET = process.env.BBB_SECRET;
const BOT_COUNT = parseInt(process.env.BOTS || "1");
const DURATION = parseInt(process.env.DURATION || "60");

if (!BBB_URL || !BBB_SECRET) {
    console.error("❌ BŁĄD: Brak zmiennych BBB_URL lub BBB_SECRET!");
    process.exit(1);
}

function getJoinUrl(username) {
    const params = `meetingID=test-docker&fullName=${username}&password=ap&joinViaHtml5=true`;
    const checksum = crypto.createHash('sha1').update(`join${params}${BBB_SECRET}`).digest('hex');
    let baseUrl = BBB_URL.endsWith('/') ? BBB_URL : BBB_URL + '/';
    if (!baseUrl.endsWith('api/')) baseUrl += 'api/';
    baseUrl = baseUrl.replace(/([^:])\/\/+/g, "$1/");
    return `${baseUrl}join?${params}&checksum=${checksum}`;
}

// ... (początek bez zmian: importy, getJoinUrl)

async function startBot(id) {
    const username = `DockerBot-${id}`;
    // UWAGA: Jeśli nie masz pliku audio.wav w /app/media, pierwszy bot może się wywalić!
    const isSpeaker = false; // Ustaw na false, dopóki nie pobierzesz audio.wav

    const browser = await chromium.launch({
        headless: true,
        args: [
            '--use-fake-ui-for-media-stream',
            '--use-fake-device-for-media-stream',
            '--use-file-for-fake-video-capture=/app/media/video.y4m', // Wskazuje plik wideo
            '--no-sandbox',
            '--disable-setuid-sandbox',
            '--disable-dev-shm-usage',
            '--disable-gpu', // Wyłączenie GPU w trybie headless
            '--blink-settings=imagesEnabled=false', // Nie pobieraj i nie renderuj grafik ze strony
            '--disable-extensions'
        ]
    });

    const context = await browser.newContext({ permissions: ['microphone', 'camera'] });
    const page = await context.newPage();

    await page.exposeFunction('getSystemStats', () => {
        return {
            load: os.loadavg()[0].toFixed(2),
            mem: ((os.totalmem() - os.freemem()) / 1024 / 1024 / 1024).toFixed(2) + "GB",
            uptime: Math.floor(os.uptime() / 60) + "m"
        };
    });

    // POPRAWKA HAKOWANIA KAMERY
    // await page.addInitScript((botId) => {
    //     const originalGetUserMedia = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    //     navigator.mediaDevices.getUserMedia = async (constraints) => {
    //         if (constraints.video) {
    //             const canvas = document.createElement('canvas');
    //             canvas.width = 640;
    //             canvas.height = 480;
    //             // WAŻNE: Musi być w DOM, żeby Headless go renderował
    //             canvas.style.position = 'fixed';
    //             canvas.style.top = '0';
    //             canvas.style.zIndex = '-1';
    //             document.body.appendChild(canvas);
    //
    //             const ctx = canvas.getContext('2d');
    //             const stream = canvas.captureStream(2); // 10 FPS
    //
    //             const draw = async () => {
    //                 ctx.fillStyle = '#000';
    //                 ctx.fillRect(0, 0, 640, 480);
    //                 ctx.fillStyle = '#0f0';
    //                 ctx.font = '35px monospace';
    //
    //                 let stats = { load: '?', mem: '?', uptime: '?' };
    //                 try { stats = await window.getSystemStats(); } catch(e) {}
    //
    //                 ctx.fillText(`BOT: ${botId}`, 40, 80);
    //                 ctx.fillText(`CPU: ${stats.load}`, 40, 160);
    //                 ctx.fillText(`RAM: ${stats.mem}`, 40, 240);
    //                 ctx.fillText(`UPT: ${stats.uptime}`, 40, 320);
    //                 ctx.fillText(`TIME: ${new Date().toLocaleTimeString()}`, 40, 400);
    //
    //                 setTimeout(draw, 1000); // Rysuj co 100ms
    //             };
    //             draw();
    //             return stream;
    //         }
    //         return originalGetUserMedia(constraints);
    //     };
    // }, username);

    try {
        console.log(`[${username}] 🚪 Wchodzę...`);
        await page.goto(getJoinUrl(username), { waitUntil: 'networkidle' });

        // Klikanie w Audio (Listen Only)
        await page.waitForSelector('[data-test="listenOnlyBtn"]', { timeout: 30000 });
        await page.click('[data-test="listenOnlyBtn"]');

        // Zamykanie modala powitalnego
        const closeBtn = '[data-test="sessionDetailsModal"] [data-test="closeModal"]';
        try {
            await page.waitForSelector(closeBtn, { timeout: 20000 });
            await page.click(closeBtn);
        } catch (e) {}

        // Klikanie w kamerę
        console.log(`[${username}] 📷 Start kamery...`);
        await page.waitForSelector('[data-test="joinVideo"]', { timeout: 20000 });
        await page.click('[data-test="joinVideo"]');

        const startSharing = '[data-test="startSharingWebcam"]';
        await page.waitForSelector(startSharing, { timeout: 20000 });
        await page.click(startSharing);
        console.log(`[${username}] ✅ NADAJE!`);

        await page.waitForTimeout(DURATION * 1000);
    } catch (e) {
        console.error(`[${username}] ❌ BŁĄD: ${e.message}`);
        await page.screenshot({ path: `/app/media/error-${username}.png` });
    } finally {
        await browser.close();
    }
}
// ... reszta pętli startowej

(async () => {
    console.log(`🚀 Start testu. Botów: ${BOT_COUNT}`);
    for(let i=0; i<BOT_COUNT; i++) {
        startBot(i);
        await new Promise(r => setTimeout(r, 20000)); // 4s odstępu, żeby maszyna AWS nadążyła z renderowaniem
    }
})();