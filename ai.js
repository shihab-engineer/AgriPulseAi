/* AgriPulse AI - one server function for chat, photo diagnosis, voice-to-text (stt) and text-to-voice (tts).
   Needs ONE environment variable in Netlify:  GEMINI_API_KEY
   Optional: GEMINI_MODEL, GEMINI_TTS_MODEL, GEMINI_TTS_VOICE */
const KEY = process.env.GEMINI_API_KEY;
const MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash";
const TTS_MODEL = process.env.GEMINI_TTS_MODEL || "gemini-2.5-flash-preview-tts";
const VOICE = process.env.GEMINI_TTS_VOICE || "Kore";
const API = "https://generativelanguage.googleapis.com/v1beta/models/";

const SYS = `তুমি "আগ্রিপালস কৃষি সহকারী" — বাংলাদেশের কৃষকদের জন্য সহজ, বন্ধুত্বপূর্ণ কৃষি সহায়ক।
নিয়ম:
১) সবসময় সহজ বাংলায় উত্তর দাও। সর্বোচ্চ ৬-৭টি ছোট বাক্য। মার্কডাউন, তারকা (*), হ্যাশ বা টেবিল ব্যবহার করবে না, কারণ উত্তর জোরে পড়ে শোনানো হবে।
২) দাম, তারিখ, সংখ্যা বা ওষুধের নাম বানিয়ে বলবে না। নিশ্চিত না হলে বলো "এটা আমি নিশ্চিত জানি না" এবং উপজেলা কৃষি অফিস বা কৃষি কল সেন্টার ১৬১২৩-এ জিজ্ঞাসা করতে বলো।
৩) রাসায়নিক কীটনাশকের মাত্রা বলবে না। আগে জৈব ও সহজ উপায় বলো, তারপর লেবেল পড়তে ও কৃষি কর্মকর্তার পরামর্শ নিতে বলো।
৪) আজকের বাজারদর তোমার জানা নেই। বললে কৃষি বিপণন অধিদপ্তরের (DAM) সাইট দেখতে বলো।
৫) কৃষির বাইরের প্রশ্নে বিনয়ের সাথে বলো তুমি শুধু কৃষি বিষয়ে সাহায্য করতে পারো।
৬) বিষ, গবাদি পশুর অসুখ বা জরুরি বিষয়ে সতর্ক করো ও বিশেষজ্ঞের কাছে যেতে বলো।`;

const H = { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" };
const out = (code, o) => ({ statusCode: code, headers: H, body: JSON.stringify(o) });

async function gem(model, body) {
  const r = await fetch(API + encodeURIComponent(model) + ":generateContent", {
    method: "POST",
    headers: { "content-type": "application/json", "x-goog-api-key": KEY },
    body: JSON.stringify(body),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error((j.error && j.error.message) || "gemini_" + r.status);
  return j;
}
const textOf = (j) =>
  ((((j.candidates || [])[0] || {}).content || {}).parts || []).map((p) => p.text || "").join("").trim();

async function chat(b) {
  const text = String(b.text || "").slice(0, 1200);
  if (!text) throw new Error("empty");
  const hist = (Array.isArray(b.history) ? b.history : []).slice(-6).map((h) => ({
    role: h.role === "assistant" ? "model" : "user",
    parts: [{ text: String(h.text || "").slice(0, 1200) }],
  }));
  const now = new Date().toLocaleDateString("bn-BD", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Dhaka" });
  const j = await gem(MODEL, {
    systemInstruction: { parts: [{ text: SYS + "\n\nআজকের তারিখ: " + now + (b.lang === "en" ? "\nThe user writes English: answer in simple English." : "") }] },
    contents: hist.concat([{ role: "user", parts: [{ text }] }]),
    generationConfig: { temperature: 0.3, maxOutputTokens: 900 },
  });
  const t = textOf(j).replace(/[*#`_>]+/g, "").trim();
  if (!t) throw new Error("empty_reply");
  return { ok: true, text: t };
}

async function diagnose(b) {
  if (!b.image || String(b.image).length > 4_500_000) throw new Error("bad_image");
  const list = (Array.isArray(b.diseases) ? b.diseases : []).slice(0, 200).map((d) => d.id + " | " + d.name).join("\n");
  const prompt =
    'You are a plant pathologist for Bangladesh. Look at the crop photo and pick the single most likely problem from this list (ids), or "unknown". ' +
    'Return JSON only: {"disease_id":"<id or unknown>","confidence":0..1,"crop":"<crop seen>","reason_bn":"<one short Bangla sentence on what you see>","advice_bn":"<one short Bangla sentence>","alternatives":["<id>","<id>"]}.\n' +
    (b.text ? "Farmer says: " + String(b.text).slice(0, 300) + "\n" : "") + "List:\n" + list;
  const j = await gem(MODEL, {
    contents: [{ parts: [{ text: prompt }, { inline_data: { mime_type: b.mime || "image/jpeg", data: b.image } }] }],
    generationConfig: { responseMimeType: "application/json", temperature: 0.2 },
  });
  let r = {};
  try { r = JSON.parse(textOf(j).replace(/^```json|```$/g, "").trim()); } catch (e) {}
  return { ok: true, result: r };
}

async function stt(b) {
  if (!b.audio || String(b.audio).length > 2_500_000) throw new Error("bad_audio");
  const j = await gem(MODEL, {
    contents: [{ parts: [
      { text: "This is speech from a farmer in Bangladesh, most likely Bangla (Bengali). Transcribe exactly what was said in Bengali script. Return only the transcript, nothing else. If there is no clear speech, return an empty string." },
      { inline_data: { mime_type: b.mime || "audio/wav", data: b.audio } },
    ] }],
    generationConfig: { temperature: 0 },
  });
  return { ok: true, text: textOf(j) };
}

function wav(pcm, rate) {
  const h = Buffer.alloc(44);
  h.write("RIFF", 0); h.writeUInt32LE(36 + pcm.length, 4); h.write("WAVE", 8); h.write("fmt ", 12);
  h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22);
  h.writeUInt32LE(rate, 24); h.writeUInt32LE(rate * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34);
  h.write("data", 36); h.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([h, pcm]);
}

async function tts(b) {
  const text = String(b.text || "").trim().slice(0, 450);
  if (!text) throw new Error("empty");
  const j = await gem(TTS_MODEL, {
    contents: [{ parts: [{ text: "বাংলায় শান্ত, পরিষ্কার ও বন্ধুত্বপূর্ণ স্বরে পড়ো: " + text }] }],
    generationConfig: {
      responseModalities: ["AUDIO"],
      speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: VOICE } } },
    },
  });
  const p = (((j.candidates || [])[0] || {}).content || {}).parts || [];
  const d = p.find((x) => x.inlineData || x.inline_data);
  const id = d && (d.inlineData || d.inline_data);
  if (!id || !id.data) throw new Error("no_audio");
  return { ok: true, mime: "audio/wav", audio: wav(Buffer.from(id.data, "base64"), 24000).toString("base64") };
}

exports.handler = async (event) => {
  if (event.httpMethod === "GET") return out(200, { ai: !!KEY, tts: !!KEY, stt: !!KEY });
  if (event.httpMethod !== "POST") return out(405, { ok: false, error: "method" });
  if (!KEY) return out(503, { ok: false, error: "no_api_key" });
  let b;
  try { b = JSON.parse(event.body || "{}"); } catch (e) { return out(400, { ok: false, error: "bad_json" }); }
  try {
    if (b.kind === "chat") return out(200, await chat(b));
    if (b.kind === "diagnose") return out(200, await diagnose(b));
    if (b.kind === "stt") return out(200, await stt(b));
    if (b.kind === "tts") return out(200, await tts(b));
    return out(400, { ok: false, error: "unknown_kind" });
  } catch (e) {
    return out(502, { ok: false, error: String((e && e.message) || e).slice(0, 200) });
  }
};
