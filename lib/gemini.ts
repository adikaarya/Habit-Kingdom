import { GoogleGenAI, Type } from '@google/genai';
import { sanitizeIndonesianText } from './dates';
import { buildFallbackInterpretation } from './fallback-interpret';
import type {
  AdvisorId,
  Archetype,
  Campaign,
  CouncilSummaryData,
  DailyLog,
  DialogueEntry,
  DialoguePool,
  HabitInterpretation,
  Monument,
} from './types';

const DEFAULT_MODEL = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
const MODEL_FALLBACK_ORDER = [
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite',
  'gemini-3.5-flash',
  'gemini-2.5-flash-lite',
  'gemini-2.5-flash',
];

function sanitizeDialogueEntry(entry: DialogueEntry): DialogueEntry {
  return {
    done: [
      sanitizeIndonesianText(entry.done?.[0] || 'Langkah baik hari ini membuat kerajaan semakin bersinar.'),
      sanitizeIndonesianText(entry.done?.[1] || 'Konsistensi Baginda memberi semangat baru bagi seluruh warga.'),
    ],
    miss: [
      sanitizeIndonesianText(entry.miss?.[0] || 'Tidak apa terlewat satu hari, kita hanya mundur selangkah saja.'),
      sanitizeIndonesianText(entry.miss?.[1] || 'Besok selalu menjadi kesempatan baru untuk melanjutkan perjalanan.'),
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
          'Langkah baik hari ini membuat kerajaan semakin bersinar.',
          'Konsistensi Baginda memberi semangat baru bagi seluruh warga.',
        ],
        miss: [
          'Tidak apa terlewat satu hari, kita hanya mundur selangkah saja.',
          'Besok selalu menjadi kesempatan baru untuk melanjutkan perjalanan.',
        ],
        monument: 'Monumen emas kini berdiri megah di pelataran kerajaan.',
      }
    );
  }
  return result;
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

const DIALOGUE_ENTRY_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    done: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    miss: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    monument: { type: Type.STRING },
  },
  required: ['done', 'miss', 'monument'],
};

const INTERPRET_SCHEMA = {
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
    lore_name: { type: Type.STRING },
    lore_desc: { type: Type.STRING },
    counter_bad_habit: { type: Type.STRING, nullable: true },
    visual_change_done: { type: Type.STRING },
    visual_change_miss: { type: Type.STRING },
    dialogue_pool: {
      type: Type.OBJECT,
      properties: {
        vizier: DIALOGUE_ENTRY_SCHEMA,
        commander: DIALOGUE_ENTRY_SCHEMA,
        ustad: DIALOGUE_ENTRY_SCHEMA,
        scientist: DIALOGUE_ENTRY_SCHEMA,
      },
      required: ['vizier', 'commander', 'ustad', 'scientist'],
    },
  },
  required: [
    'archetype',
    'lead_advisor',
    'lore_name',
    'lore_desc',
    'counter_bad_habit',
    'visual_change_done',
    'visual_change_miss',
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

async function callGeminiJson<T>(prompt: string, schema: object): Promise<T> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY_MISSING');
  }

  const ai = new GoogleGenAI({ apiKey });
  const modelsToTry = Array.from(new Set([DEFAULT_MODEL, ...MODEL_FALLBACK_ORDER]));

  let lastError: unknown;
  for (const model of modelsToTry) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: prompt,
        config: {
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

export async function interpretHabit(
  habitText: string,
  targetDays: 30 | 60 | 90
): Promise<HabitInterpretation> {
  const cleanHabit = habitText.trim().slice(0, 140);
  if (!process.env.GEMINI_API_KEY) {
    return buildFallbackInterpretation(cleanHabit, targetDays);
  }

  const prompt = `Kamu adalah Game Master untuk aplikasi pelacak kebiasaan bertema kerajaan Nusantara abad pertengahan yang hangat bernama "Kerajaan Habit".
Pengguna adalah Baginda Raja.

Kebiasaan baru: "${cleanHabit}"
Durasi kampanye: ${targetDays} hari

Tafsirkan kebiasaan tersebut ke dalam dunia kerajaan Nusantara dengan aturan berikut:
1. Pilih archetype paling pas:
   - "threat": kebiasaan untuk mengalahkan musuh/bahaya malam/kecanduan (contoh: tidur tepat waktu melawan Begadang).
   - "fog": kebiasaan membersihkan kekacauan, boros, atau kebiasaan menunda.
   - "tower": kebiasaan belajar, membaca, menulis, fokus, pengetahuan.
   - "garden": kebiasaan spiritual, dzikir, ketenangan, syukur, perawatan diri lembut.
   - "guild": kebiasaan fisik, olahraga, makan sehat, hidrasi, ketangguhan.
2. Pilih lead_advisor paling relevan:
   - "vizier" (Penasihat Aldric, Wisdom & Psikologis)
   - "commander" (Panglima Bram, Fisik & Tubuh)
   - "ustad" (Ustad Hasan, Religius & Spiritual)
   - "scientist" (Ilmuwan Arka, Logika & Otak)
3. counter_bad_habit: isi dengan kebiasaan buruk yang otomatis terlawan (misal "Begadang" untuk tidur jam 21.00), atau null jika tidak jelas.
4. Bahasa Indonesia harus sangat alami, hangat, ramah, ringkas (maksimal 2 kalimat per dialog), tanpa gaya kaku AI, dan TANPA tanda em-dash (—) atau en-dash (–).
5. dialogue_pool wajib mengisi ke-4 penasihat: done berisi tepat 2 variasi kalimat saat selesai, miss berisi tepat 2 variasi kalimat yang suportif (ingat aturan anti-burnout: hanya mundur 1 hari, bukan reset 0), monument berisi 1 pesan perayaan saat kampanye ${targetDays} hari selesai.`;

  try {
    const raw = await callGeminiJson<HabitInterpretation>(
      prompt,
      INTERPRET_SCHEMA
    );
    const archetype = VALID_ARCHETYPES.includes(raw.archetype)
      ? raw.archetype
      : 'garden';
    const lead_advisor = VALID_ADVISORS.includes(raw.lead_advisor)
      ? raw.lead_advisor
      : 'vizier';

    return {
      archetype,
      lead_advisor,
      lore_name: sanitizeIndonesianText(raw.lore_name || 'Kampanye Nusantara').slice(0, 60),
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
      dialogue_pool: sanitizePool(raw.dialogue_pool),
      source: 'gemini',
    };
  } catch (err) {
    console.warn('Gemini interpret fallback:', err);
    return buildFallbackInterpretation(cleanHabit, targetDays);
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
      (c) => `- ${c.habit_text} (${c.progress_days}/${c.target_days} hari, penasihat: ${c.lead_advisor})`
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

Buat ringkasan sidang mingguan dalam Bahasa Indonesia yang hangat, alami, jujur, tidak menghakimi, maksimal 2 kalimat per penasihat, dan TANPA em-dash (—) atau en-dash (–).`;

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
