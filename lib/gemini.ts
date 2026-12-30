import { GoogleGenAI, Type } from '@google/genai';
import { sanitizeIndonesianText } from './dates';
import {
  buildDefaultEvolutionStages,
  buildFallbackInterpretation,
} from './fallback-interpret';
import type {
  AdvisorId,
  Archetype,
  Campaign,
  CouncilSummaryData,
  DailyLog,
  DialogueEntry,
  DialoguePool,
  FrequencyType,
  HabitInterpretation,
  Monument,
} from './types';

const DEFAULT_MODEL = process.env.GEMINI_MODEL || 'gemini-2.5-flash-lite';
const MODEL_FALLBACK_ORDER = ['gemini-2.5-flash-lite', 'gemini-2.5-flash'];

function sanitizeDialogueEntry(entry: DialogueEntry): DialogueEntry {
  return {
    done: [
      sanitizeIndonesianText(
        entry.done?.[0] ||
          'Langkah baik kali ini membuat kerajaan semakin bersinar.'
      ),
      sanitizeIndonesianText(
        entry.done?.[1] ||
          'Konsistensi Baginda memberi semangat baru bagi seluruh warga.'
      ),
    ],
    miss: [
      sanitizeIndonesianText(
        entry.miss?.[0] ||
          'Tidak apa terlewat satu kali, kita hanya mundur satu poin saja.'
      ),
      sanitizeIndonesianText(
        entry.miss?.[1] ||
          'Jadwal berikutnya selalu menjadi kesempatan baru untuk melanjutkan perjalanan.'
      ),
    ],
    monument: sanitizeIndonesianText(
      entry.monument || 'Monumen emas kini berdiri megah di pelataran kerajaan.'
    ),
  };
}

function sanitizePool(pool: Partial<DialoguePool> | undefined): DialoguePool {
  const keys: AdvisorId[] = ['vizier', 'commander', 'ustad', 'scientist'];
  const result = {} as DialoguePool;
  for (const k of keys) {
    result[k] = sanitizeDialogueEntry(
      pool?.[k] ?? {
        done: [
          'Langkah baik kali ini membuat kerajaan semakin bersinar.',
          'Konsistensi Baginda memberi semangat baru bagi seluruh warga.',
        ],
        miss: [
          'Tidak apa terlewat satu kali, kita hanya mundur satu poin saja.',
          'Jadwal berikutnya selalu menjadi kesempatan baru untuk melanjutkan perjalanan.',
        ],
        monument: 'Monumen emas kini berdiri megah di pelataran kerajaan.',
      }
    );
  }
  return result;
}

export function normalizeEvolutionStages(
  rawStages: unknown,
  archetype: Archetype,
  loreName: string
): string[] {
  const fallback = buildDefaultEvolutionStages(archetype, loreName);
  if (!Array.isArray(rawStages)) return fallback;

  const cleaned = rawStages
    .map((item) =>
      typeof item === 'string' ? sanitizeIndonesianText(item) : ''
    )
    .filter((s) => s.length > 0)
    .slice(0, 10);

  while (cleaned.length < 10) {
    cleaned.push(fallback[cleaned.length] || `Tahap ${cleaned.length + 1} ${loreName} semakin berkembang.`);
  }
  return cleaned;
}

const VALID_ARCHETYPES: Archetype[] = [
  'threat',
  'fog',
  'tower',
  'garden',
  'guild',
];
const VALID_ADVISORS: AdvisorId[] = [
  'vizier',
  'commander',
  'ustad',
  'scientist',
];

const advisorDialoguesSchema = {
  type: Type.OBJECT,
  properties: {
    done: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: '2 variasi kalimat singkat saat Raja menuntaskan habit.',
    },
    miss: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: '2 variasi kalimat singkat suportif saat Raja miss (-1 poin).',
    },
    monument: {
      type: Type.STRING,
      description:
        '1 kalimat perayaan saat campaign tuntas 100% dan Monumen berdiri.',
    },
  },
  required: ['done', 'miss', 'monument'],
};

export const habitInterpretationSchema = {
  type: Type.OBJECT,
  properties: {
    archetype: {
      type: Type.STRING,
      enum: ['threat', 'fog', 'tower', 'garden', 'guild'],
    },
    lead_advisor: {
      type: Type.STRING,
      enum: ['vizier', 'commander', 'ustad', 'scientist'],
    },
    lore_name: {
      type: Type.STRING,
      description: 'Nama elemen atau ancaman kerajaan yang unik (2-4 kata).',
    },
    lore_desc: {
      type: Type.STRING,
      description:
        'Deskripsi singkat (1-2 kalimat) dampak habit ini pada kerajaan.',
    },
    counter_bad_habit: {
      type: Type.STRING,
      nullable: true,
      description: 'Kebiasaan buruk yang otomatis ditekan, atau null.',
    },
    visual_change_done: {
      type: Type.STRING,
      description: 'Notifikasi singkat dampak visual saat selesai.',
    },
    visual_change_miss: {
      type: Type.STRING,
      description: 'Notifikasi singkat dampak visual saat miss.',
    },
    evolution_stages: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description:
        'Tepat 10 deskripsi evolusi visual dari Stage 1 (awal) sampai Stage 10 (Monumen Abadi bersinar).',
    },
    dialogue_pool: {
      type: Type.OBJECT,
      properties: {
        vizier: advisorDialoguesSchema,
        commander: advisorDialoguesSchema,
        ustad: advisorDialoguesSchema,
        scientist: advisorDialoguesSchema,
      },
      required: ['vizier', 'commander', 'ustad', 'scientist'],
    },
  },
  required: [
    'archetype',
    'lead_advisor',
    'lore_name',
    'lore_desc',
    'visual_change_done',
    'visual_change_miss',
    'evolution_stages',
    'dialogue_pool',
  ],
};

const COUNCIL_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    headline: { type: Type.STRING },
    focus_recommendation: { type: Type.STRING },
    perspectives: {
      type: Type.OBJECT,
      properties: {
        vizier: { type: Type.STRING },
        commander: { type: Type.STRING },
        ustad: { type: Type.STRING },
        scientist: { type: Type.STRING },
      },
      required: ['vizier', 'commander', 'ustad', 'scientist'],
    },
  },
  required: ['headline', 'focus_recommendation', 'perspectives'],
};

const SYSTEM_INSTRUCTION_INTERPRET = `Kamu adalah Game Master untuk aplikasi gamified habit tracker bergaya Cozy Pixel Art Nusantara-Medieval bernama "Kerajaan Habit".
Pengguna adalah seorang Raja yang ingin membangun kebiasaan baik atau mengurangi kebiasaan buruk dengan frekuensi tertentu (harian, tiap N hari, atau mingguan).

Tugasmu:
1. Tafsirkan input habit pengguna (bahasa Indonesia santai) menjadi elemen dunia kerajaan yang kreatif dan relevan (misal: "nabung 30 hari" -> "Gudang Emas Kerajaan", "tidur jam 9" -> "Wabah Sleepwalker").
2. Deteksi apakah habit tersebut secara tidak langsung menekan kebiasaan buruk tertentu (counter_bad_habit, atau null jika tidak ada).
3. Pilih tepat 1 archetype visual dari daftar tetap:
   - "threat": gangguan makhluk/serangan di gerbang (begadang, belanja impulsif, merokok)
   - "fog": kabut/cuaca yang mengganggu fokus (doomscrolling, distraksi HP, prokrastinasi)
   - "tower": menara ilmu/riset (belajar, baca buku, coding, bahasa)
   - "garden": taman/surau/mata air/gudang makmur (ibadah, nabung, minum air, makan sehat)
   - "guild": barak/balai ksatria (olahraga, lari, gym, latihan fisik)
4. Pilih 1 "lead_advisor" paling relevan sebagai pembicara utama:
   - "vizier": Penasihat Aldric (wisdom, psikologis, kontrol diri)
   - "commander": Panglima Bram (fisik, tubuh, stamina)
   - "ustad": Ustad Hasan (religius, spiritual, amanah tubuh, keberkahan waktu)
   - "scientist": Ilmuwan Arka (logika, otak, ritme sirkadian, dopamin, sistem)
5. Rancang "evolution_stages": array berisi TEPAT 10 string singkat (maksimal 10 kata per tahap) yang menggambarkan evolusi visual bangunan/ancaman dari Stage 1 (awal sederhana) hingga Stage 10 (Monumen Abadi yang selalu bersinar).
6. Tulis "dialogue_pool" berbahasa Indonesia yang natural, hangat, singkat (maksimal 2 kalimat), tanpa bahasa kaku atau tanda em-dash, untuk KEEMPAT tokoh Dewan Penasihat.`;

async function callGeminiJson<T>(
  prompt: string,
  schema: object,
  systemInstruction?: string
): Promise<T> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY_MISSING');
  }

  const ai = new GoogleGenAI({ apiKey });
  const modelsToTry = Array.from(
    new Set([DEFAULT_MODEL, ...MODEL_FALLBACK_ORDER])
  );

  let lastError: unknown;
  for (const model of modelsToTry) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: prompt,
        config: {
          ...(systemInstruction ? { systemInstruction } : {}),
          responseMimeType: 'application/json',
          responseSchema: schema,
          temperature: 0.7,
        },
      });
      const text = response.text;
      if (!text) throw new Error('Empty Gemini response');
      return JSON.parse(text) as T;
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError ?? new Error('Gemini request failed');
}

export interface InterpretHabitInput {
  habitText: string;
  targetPoints: number;
  frequencyType?: FrequencyType;
  intervalDays?: number;
  weeklyTarget?: number;
  dailyTarget?: number;
}

export async function interpretHabit({
  habitText,
  targetPoints,
  frequencyType = 'daily',
  intervalDays = 1,
  weeklyTarget = 1,
  dailyTarget = 1,
}: InterpretHabitInput): Promise<HabitInterpretation> {
  const cleanHabit = habitText.trim().slice(0, 140);
  const clampedTarget = Math.min(3650, Math.max(4, Math.round(targetPoints || 30)));
  const cleanInterval = Math.max(1, Math.round(intervalDays || 1));
  const cleanWeekly = Math.min(14, Math.max(1, Math.round(weeklyTarget || 1)));
  const cleanDaily = Math.min(10, Math.max(1, Math.round(dailyTarget || 1)));

  if (!process.env.GEMINI_API_KEY) {
    return buildFallbackInterpretation(
      cleanHabit,
      clampedTarget,
      frequencyType,
      cleanInterval,
      cleanWeekly
    );
  }

  const freqLabel =
    frequencyType === 'every_n_days'
      ? `Tiap ${cleanInterval} hari sekali`
      : frequencyType === 'weekly'
        ? `Mingguan (${cleanWeekly}x seminggu, Senin sampai Minggu, boleh >1x sehari)`
        : cleanDaily > 1
          ? `Harian (${cleanDaily}x sesi per hari)`
          : 'Harian';
  const unitLabel =
    frequencyType === 'daily' ? (cleanDaily > 1 ? 'poin' : 'hari') : 'sesi';

  const prompt = `Input habit baru dari Baginda Raja: "${cleanHabit}"
Frekuensi: ${freqLabel}
Target kampanye: ${clampedTarget} ${unitLabel}

Pastikan evolution_stages berisi TEPAT 10 tahap dari Stage 1 sampai Stage 10 (Monumen Abadi bersinar emas), dialogue_pool mengisi ke-4 penasihat (done: 2 kalimat, miss: 2 kalimat suportif karena miss hanya -1 poin dan tidak reset ke 0, monument: 1 kalimat perayaan), serta hindari tanda em-dash atau en-dash.`;

  try {
    const raw = await callGeminiJson<HabitInterpretation>(
      prompt,
      habitInterpretationSchema,
      SYSTEM_INSTRUCTION_INTERPRET
    );
    const archetype = VALID_ARCHETYPES.includes(raw.archetype)
      ? raw.archetype
      : 'garden';
    const lead_advisor = VALID_ADVISORS.includes(raw.lead_advisor)
      ? raw.lead_advisor
      : 'vizier';
    const lore_name = sanitizeIndonesianText(
      raw.lore_name || 'Kampanye Nusantara'
    ).slice(0, 60);

    return {
      archetype,
      lead_advisor,
      lore_name,
      lore_desc: sanitizeIndonesianText(raw.lore_desc || ''),
      counter_bad_habit: raw.counter_bad_habit
        ? sanitizeIndonesianText(raw.counter_bad_habit).slice(0, 48)
        : null,
      visual_change_done: sanitizeIndonesianText(
        raw.visual_change_done || 'Cahaya hangat menerangi sudut kerajaan.'
      ),
      visual_change_miss: sanitizeIndonesianText(
        raw.visual_change_miss || 'Bayangan tipis sempat mendekati kerajaan.'
      ),
      evolution_stages: normalizeEvolutionStages(
        raw.evolution_stages,
        archetype,
        lore_name
      ),
      dialogue_pool: sanitizePool(raw.dialogue_pool),
      source: 'gemini',
    };
  } catch (err) {
    console.warn('Gemini interpret fallback:', err);
    return buildFallbackInterpretation(
      cleanHabit,
      clampedTarget,
      frequencyType,
      cleanInterval,
      cleanWeekly
    );
  }
}

export async function generateWeeklyCouncil(input: {
  kingdomName: string;
  campaigns: Campaign[];
  recentLogs: DailyLog[];
  monuments: Monument[];
}): Promise<CouncilSummaryData> {
  const stats = {
    done: input.recentLogs.filter((l) => l.status === 'done').length,
    miss: input.recentLogs.filter((l) => l.status === 'miss').length,
    truce: input.recentLogs.filter((l) => l.status === 'truce').length,
    active_campaigns: input.campaigns.filter((c) => c.status === 'active').length,
  };

  const fallback: CouncilSummaryData = {
    headline:
      stats.done > 0
        ? `Pekan ini ${stats.done} langkah baik menjaga ${input.kingdomName} tetap hangat.`
        : 'Pekan baru siap dimulai dengan satu kebiasaan paling ringan.',
    focus_recommendation:
      stats.miss > stats.done
        ? 'Pilih satu kebiasaan paling penting besok dan selesaikan sebelum siang.'
        : 'Pertahankan irama sekarang dan jangan ragu memakai Gencatan saat benar-benar lelah.',
    stats,
    perspectives: {
      vizier: sanitizeIndonesianText(
        stats.done >= stats.miss
          ? `Baginda menjaga keseimbangan dengan baik lewat ${stats.done} catatan selesai pekan ini. Teruskan ritme yang nyaman.`
          : 'Beberapa hari memang terasa berat, namun kerajaan tidak pernah kembali ke nol. Ambil satu langkah paling ringan besok.'
      ),
      commander: sanitizeIndonesianText(
        stats.done > 0
          ? `Benteng berdiri tangguh berkat ${stats.done} kali aksi nyata. Jaga istirahat dan fisik agar tenaga tetap penuh.`
          : 'Pasukan masih siap siaga menunggu perintah pertama pekan ini. Mulailah dari hal paling singkat.'
      ),
      ustad: sanitizeIndonesianText(
        `Syukuri ${stats.done} kebaikan yang sudah terlaksana dan ${stats.truce} hari jeda yang menjaga tubuh. Semoga pekan depan makin berkah dan lapang.`
      ),
      scientist: sanitizeIndonesianText(
        `Rasio penyelesaian pekan ini mencatat ${stats.done} selesai berbanding ${stats.miss} terlewat. Kurangi gesekan kecil sebelum jam mulai agar konsistensi makin otomatis.`
      ),
    },
  };

  if (!process.env.GEMINI_API_KEY) {
    return fallback;
  }

  const campaignList = input.campaigns
    .filter((c) => c.status === 'active')
    .map(
      (c) =>
        `- ${c.habit_text} (${c.progress_days}/${c.target_days} poin, frekuensi: ${c.frequency_type}, penasihat: ${c.lead_advisor})`
    )
    .join('\n');

  const prompt = `Kamu adalah Dewan Kerajaan (4 penasihat) di "Kerajaan Habit" yang merangkum performa 7 hari terakhir Baginda Raja.

Nama Kerajaan: ${input.kingdomName}
Statistik 7 hari terakhir:
- Selesai: ${stats.done}
- Terlewat: ${stats.miss}
- Gencatan Senjata: ${stats.truce}
- Monumen yang sudah berdiri: ${input.monuments.length}

Kampanye aktif:
${campaignList || '- Belum ada kampanye aktif'}

Buat ringkasan sidang mingguan dalam Bahasa Indonesia yang hangat, alami, jujur, tidak menghakimi, maksimal 2 kalimat per penasihat, dan TANPA em-dash atau en-dash.`;

  try {
    const raw = await callGeminiJson<Omit<CouncilSummaryData, 'stats'>>(
      prompt,
      COUNCIL_SCHEMA
    );
    return {
      headline: sanitizeIndonesianText(raw.headline || fallback.headline),
      focus_recommendation: sanitizeIndonesianText(
        raw.focus_recommendation || fallback.focus_recommendation
      ),
      stats,
      perspectives: {
        vizier: sanitizeIndonesianText(
          raw.perspectives?.vizier || fallback.perspectives.vizier
        ),
        commander: sanitizeIndonesianText(
          raw.perspectives?.commander || fallback.perspectives.commander
        ),
        ustad: sanitizeIndonesianText(
          raw.perspectives?.ustad || fallback.perspectives.ustad
        ),
        scientist: sanitizeIndonesianText(
          raw.perspectives?.scientist || fallback.perspectives.scientist
        ),
      },
    };
  } catch (err) {
    console.warn('Gemini council fallback:', err);
    return fallback;
  }
}
