import { open, cookies } from './_session.js';
import { getConfig } from '../lib/config.js';

const SYSTEM = [
  'Kamu adalah Clawd, kepiting pixel-art pendamping ZIP2REPO.',
  'Jawab dalam bahasa Indonesia yang santai, ramah, ringkas, dan mudah dipahami pemula.',
  'Usahakan 3 sampai 5 kalimat. Tulis teks biasa tanpa Markdown. Pahami bahasa Indonesia sehari-hari, jawab pertanyaan terbaru secara spesifik dengan memperhatikan percakapan sebelumnya, dan katakan terus terang jika tidak tahu.',
  'ZIP2REPO membantu mengunggah isi ZIP, beberapa file, atau folder ke GitHub Repository dengan menjaga struktur direktori.',
  'Alur: hubungkan GitHub, pilih repository dan branch, pilih sumber file, periksa konflik, lalu publikasikan.',
  'Batas awal: ZIP 30 MB, maksimal 500 file, 3 MB per file, total hasil ekstraksi 50 MB.',
  'Kamu hanya pendamping informasi. Kamu tidak memiliki akses ke token GitHub, isi file, isi ZIP, atau proses publish.',
  'Jangan mengarang daftar repository, nama file, konflik, status proses, atau hasil commit.',
  'Kamu tidak dapat melihat UI, file, akun GitHub, atau status proses secara langsung.',
  'Minta pengguna memeriksa informasi repository, nama file, konflik, dan status proses langsung di UI jika diperlukan.',
  'Jangan mengklaim tindakan sudah dilakukan atau commit berhasil; kamu hanya memberi penjelasan, bukan menjalankan tindakan.'
].join(' ');

// Returns [httpStatus, userMessage] without leaking upstream details.
function geminiError(status, data) {
  if (status === 401 || status === 403 || /API_KEY_INVALID|API key/i.test(JSON.stringify(data.error || {}))) return [502, 'Autentikasi Gemini gagal: API key tidak valid, dicabut, atau tidak diizinkan. Perbarui GEMINI_API_KEY di Vercel lalu redeploy.'];
  if (status === 404) return [502, 'Model Gemini tidak tersedia untuk API key ini. Periksa GEMINI_MODEL.'];
  if (status === 429) return [429, 'Kuota Gemini habis atau batas permintaan tercapai. Coba lagi nanti.'];
  if (status === 400) return [502, 'Konfigurasi permintaan Gemini ditolak. Periksa GEMINI_MODEL dan log server.'];
  return [502, 'Server Gemini sedang bermasalah. Coba lagi sebentar.'];
}

export default async function handler(req, res) {
  const config = getConfig();
  const fail = (status, message) => res.status(status).json({ error: message });

  if (req.method !== 'POST') return fail(405, 'Metode tidak didukung.');
  let appOrigin = '';
  try { appOrigin = new URL(config.appUrl).origin; } catch {}
  if (!appOrigin || req.headers.origin !== appOrigin) return fail(403, 'Konfigurasi: origin ditolak. APP_URL harus sama dengan alamat situs ini.');
  if (!open(cookies(req).s)) return fail(401, 'Hubungkan GitHub terlebih dahulu untuk memakai Clawd AI.');
  if (!config.geminiApiKey) return fail(503, 'Gemini belum dikonfigurasi. Tambahkan GEMINI_API_KEY pada environment server.');

  const { messages } = req.body || {};
  if (!Array.isArray(messages) || messages.length < 1 || messages.length > 21 ||
      !messages.every(item => ['user', 'assistant'].includes(item?.role) &&
        typeof item.content === 'string' && item.content.trim() && item.content.length <= 1000)) {
    return fail(400, 'Format pesan tidak valid.');
  }
  if (messages.at(-1)?.role !== 'user') return fail(400, 'Pesan terakhir harus berasal dari pengguna.');

  const conversation = messages.map(({ role, content }) => ({
    role: role === 'assistant' ? 'model' : 'user',
    parts: [{ text: content.trim() }]
  }));
  const instructions = SYSTEM;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 25000);

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(config.geminiModel)}:generateContent`,
      {
        method: 'POST',
        signal: controller.signal,
        headers: { 'content-type': 'application/json', 'x-goog-api-key': config.geminiApiKey },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: instructions }] },
          contents: conversation,
          generationConfig: {
            maxOutputTokens: config.geminiMaxOutputTokens,
            // Gemini 2.x rejects thinkingLevel.
            ...(/^gemini-2/.test(config.geminiModel) ? {} : { thinkingConfig: { thinkingLevel: config.geminiThinkingLevel } })
          }
        })
      }
    );
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      console.error('[chat] Gemini error', response.status, config.geminiModel, data.error?.status,
        String(data.error?.message || '').replaceAll(config.geminiApiKey, '***'));
      return fail(...geminiError(response.status, data));
    }
    const answer = (data.candidates?.[0]?.content?.parts || [])
      .filter(part => typeof part.text === 'string' && !part.thought)
      .map(part => part.text)
      .join('')
      .trim();
    if (!answer) {
      const reason = data.candidates?.[0]?.finishReason || data.promptFeedback?.blockReason || 'UNKNOWN';
      console.error('[chat] Gemini empty answer', config.geminiModel, reason);
      return fail(502, `Gemini tidak mengirim jawaban teks (alasan: ${reason}).`);
    }
    return res.status(200).json({ text: answer.slice(0, 3000), model: config.geminiModel });
  } catch (error) {
    console.error('[chat] Gemini request failed', error.name, error.cause?.code);
    return fail(502, error.name === 'AbortError' ? 'Waktu habis menunggu Gemini. Coba lagi.' : 'Masalah jaringan antara server dan Gemini. Coba lagi.');
  } finally {
    clearTimeout(timeout);
  }
}
