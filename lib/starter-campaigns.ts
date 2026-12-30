import {
  addDays,
  computeCastleLevel,
  getLocalDateString,
  getLocalMonthString,
  hydrateCampaignState,
} from './dates';
import { buildDefaultEvolutionStages } from './fallback-interpret';
import type {
  Campaign,
  DialoguePool,
  FrequencyType,
  KingdomStateResponse,
  Monument,
} from './types';

export interface StarterCampaignTemplate {
  habit_text: string;
  counter_bad_habit: string | null;
  archetype: Campaign['archetype'];
  lead_advisor: Campaign['lead_advisor'];
  lore_name: string;
  lore_desc: string;
  visual_change_done: string;
  visual_change_miss: string;
  target_days: number;
  progress_days: number;
  frequency_type: FrequencyType;
  interval_days: number;
  weekly_target: number;
  daily_target: number;
  grid_x: number;
  grid_y: number;
  days_ago_started: number;
  evolution_stages: string[];
  dialogue_pool: DialoguePool;
}

export const STARTER_CAMPAIGNS: StarterCampaignTemplate[] = [
  {
    habit_text: 'Tidur sebelum jam 21.00',
    counter_bad_habit: 'Begadang',
    archetype: 'threat',
    lead_advisor: 'commander',
    lore_name: 'Wabah Sleepwalker Gerbang',
    lore_desc:
      'Sosok ungu dari rawa malam selalu menguji gerbang selatan saat Baginda terjaga terlalu larut. Tidur lebih awal melemahkan mereka sampai lenyap.',
    visual_change_done:
      'Cahaya obor gerbang selatan menyala terang dan Sleepwalker mundur menjauh.',
    visual_change_miss:
      'Sleepwalker merayap lebih dekat ke gerbang sementara warga terlihat mengantuk.',
    target_days: 30,
    progress_days: 6,
    frequency_type: 'daily',
    interval_days: 1,
    weekly_target: 1,
    daily_target: 1,
    grid_x: 11,
    grid_y: 10,
    days_ago_started: 18,
    evolution_stages: buildDefaultEvolutionStages(
      'threat',
      'Wabah Sleepwalker Gerbang'
    ),
    dialogue_pool: {
      commander: {
        done: [
          'Mantap, Baginda! Gerbang selatan kembali kokoh dan pasukan tidur nyenyak malam ini.',
          'Istirahat tepat waktu membuat tenaga besok berlipat ganda. Sleepwalker langsung kocar-kacir.',
        ],
        miss: [
          'Semalam penjaga agak goyah, Baginda. Tidak apa, hanya mundur satu poin dan malam ini kita rebut kembali.',
          'Tubuh yang lelah mudah tersandung, tapi Baginda belum kalah. Mari rapatkan barisan lebih awal malam ini.',
        ],
        monument:
          'Luar biasa! Gerbang selatan kini bersih dari Sleepwalker dan prasasti emas berdiri megah di pelataran.',
      },
      vizier: {
        done: [
          'Keputusan bijak menutup hari lebih awal. Pikiran Baginda esok pagi akan jauh lebih jernih.',
          'Rakyat pun merasa tenang melihat lampu istana padam tepat waktu.',
        ],
        miss: [
          'Jangan terlalu keras pada diri sendiri, Baginda. Besok kita atur ulang irama malam agar lebih nyaman.',
          'Satu malam yang terlewat hanyalah jeda kecil dalam perjalanan panjang kerajaan.',
        ],
        monument:
          'Tiga puluh malam yang teratur telah melahirkan tradisi baru di istana. Monumen ini menjadi bukti keteguhan Baginda.',
      },
      ustad: {
        done: [
          'Alhamdulillah, tidur lebih awal memudahkan kita bangun dengan hati lapang di waktu subuh.',
          'Tubuh punya hak untuk beristirahat, dan malam ini Baginda menunaikannya dengan baik.',
        ],
        miss: [
          'Semoga malam ini dimudahkan untuk rehat lebih cepat. Setiap esok selalu membawa kesempatan memperbaiki niat.',
          'Kita mulai lagi dengan tenang tanpa menyalahkan diri. Istirahat yang cukup bagian dari ikhtiar.',
        ],
        monument:
          'Semoga ketekunan menjaga malam ini membawa berkah dan kesehatan berkepanjangan bagi Baginda.',
      },
      scientist: {
        done: [
          'Ritme sirkadian Baginda sangat menyukai konsistensi ini. Memori dan fokus besok akan meningkat pesat.',
          'Data istana jelas menunjukkan sinyal kantuk yang selaras saat lampu dipadamkan tepat waktu.',
        ],
        miss: [
          'Satu malam kurang tidur hanya menggeser jam biologis sedikit. Kurangi layar sejam lebih awal malam ini.',
          'Kemajuan tetap terjaga dan tidak kembali ke nol. Fokus pada pemicu kecil seperti menaruh ponsel jauh dari kasur.',
        ],
        monument:
          'Eksperimen tiga puluh hari berhasil tuntas. Pola tidur teratur kini terpatri rapi sebagai jalur kebiasaan otomatis.',
      },
    },
  },
  {
    habit_text: 'Membaca buku 20 menit setiap hari',
    counter_bad_habit: 'Scrolling tanpa arah',
    archetype: 'tower',
    lead_advisor: 'scientist',
    lore_name: 'Menara Cendekia Nusantara',
    lore_desc:
      'Setiap halaman yang selesai dibaca menambah satu susunan batu bata di menara timur. Pengetahuan membuat kerajaan selalu selangkah di depan.',
    visual_change_done:
      'Lentera biru hangat menyala di jendela Menara Cendekia dan bata baru tersusun rapi.',
    visual_change_miss:
      'Menara Cendekia tampak sunyi sebentar dan catatan bintang tertunda satu malam.',
    target_days: 30,
    progress_days: 9,
    frequency_type: 'daily',
    interval_days: 1,
    weekly_target: 1,
    daily_target: 1,
    grid_x: 10,
    grid_y: 5,
    days_ago_started: 14,
    evolution_stages: buildDefaultEvolutionStages(
      'tower',
      'Menara Cendekia Nusantara'
    ),
    dialogue_pool: {
      scientist: {
        done: [
          'Hebat, Baginda! Satu tingkat bata pengetahuan baru berhasil ditambahkan ke Menara Cendekia.',
          'Dua puluh menit fokus penuh jauh lebih tajam dibanding berjam-jam layar tanpa arah.',
        ],
        miss: [
          'Tidak masalah jika hari ini sibuk. Besok cukup buka buku dan baca satu paragraf untuk menyalakan kembali ritmenya.',
          'Progres hanya turun satu poin, fondasi menara tetap berdiri tegak menunggu Baginda kembali.',
        ],
        monument:
          'Menara Cendekia telah mencapai puncaknya! Monumen ini merayakan rasa ingin tahu yang tak pernah padam.',
      },
      vizier: {
        done: [
          'Wawasan baru memperluas cara Baginda menimbang perkara. Kerajaan beruntung memiliki pemimpin yang gemar belajar.',
          'Suasana ruang baca terasa begitu hangat setiap kali lembar buku dibuka dengan tenang.',
        ],
        miss: [
          'Ada hari ketika tenaga pikiran memang terbatas. Beri ruang sejenak lalu kembali menyapa buku besok.',
          'Buku yang setia tidak pernah marah menunggu. Satu halaman besok sudah cukup berarti.',
        ],
        monument:
          'Dari dua puluh menit sederhana lahir kebijaksanaan besar. Seluruh dewan memberi hormat pada ketekunan Baginda.',
      },
      commander: {
        done: [
          'Strategi tajam lahir dari kepala yang tenang. Bacaan hari ini menajamkan keputusan Baginda.',
          'Warga di bukit timur bahkan ikut bangga melihat menara semakin tinggi.',
        ],
        miss: [
          'Istirahat sejenak boleh, Baginda. Besok kita sambung lagi penjagaan di Menara Cendekia.',
          'Hanya mundur satu anak tangga, tidak mengulang dari dasar. Tetap semangat!',
        ],
        monument:
          'Menara timur kini menjulang setinggi awan. Tak ada lagi kebingungan yang mudah mengguncang benteng kita.',
      },
      ustad: {
        done: [
          'Ilmu yang dibaca dengan niat baik menjadi pelita bagi langkah sendiri maupun sesama.',
          'Membaca sejenak setiap hari menenangkan batin dari hiruk pikuk kabar dunia.',
        ],
        miss: [
          'Tidak mengapa terlewat hari ini. Mari niatkan lagi besok untuk mengambil hikmah meski beberapa baris saja.',
          'Perjalanan mencari ilmu selalu penuh kelokan, namun Allah mencintai amalan yang terus dijaga.',
        ],
        monument:
          'Alhamdulillah, kebiasaan membaca kini mengakar kuat. Semoga setiap ilmu yang terkumpul membawa manfaat luas.',
      },
    },
  },
  {
    habit_text: 'Sholat 5 waktu tepat waktu',
    counter_bad_habit: 'Menunda waktu ibadah',
    archetype: 'garden',
    lead_advisor: 'ustad',
    lore_name: 'Taman Surau Embun Pagi',
    lore_desc:
      'Lima waktu yang dijaga setiap hari meneduhkan hati dan membuat Surau Agung di sisi barat kerajaan makin bercahaya.',
    visual_change_done:
      'Lentera surau menyala makin hangat dan bunga melati bermekaran di pelataran barat.',
    visual_change_miss:
      'Taman Surau tetap teduh, hanya menunggu Baginda kembali menjaga irama ibadah.',
    target_days: 150,
    progress_days: 24,
    frequency_type: 'daily',
    interval_days: 1,
    weekly_target: 1,
    daily_target: 5,
    grid_x: 5,
    grid_y: 5,
    days_ago_started: 5,
    evolution_stages: buildDefaultEvolutionStages(
      'garden',
      'Taman Surau Embun Pagi'
    ),
    dialogue_pool: {
      ustad: {
        done: [
          'Hati yang diawali dengan dzikir dan syukur membuat seluruh hari terasa lebih ringan, Baginda.',
          'Taman surau berseri pagi ini. Semoga ketenangan ini menemani setiap keputusan Baginda.',
        ],
        miss: [
          'Pagi yang padat memang kerap terjadi. Besok cukup mulai dengan tiga tarikan napas tenang dan syukur.',
          'Tidak perlu cemas karena kehilangan satu poin. Pintu ketenangan selalu terbuka setiap fajar tiba.',
        ],
        monument:
          'Enam puluh fajar yang teduh kini abadi sebagai monumen di pelataran. Semoga berkahnya tak pernah putus.',
      },
      vizier: {
        done: [
          'Kejernihan pagi hari adalah bekal terbaik sebelum menghadapi hiruk pikuk istana.',
          'Warga yang melintas di taman tampak lebih ramah dan ringan langkahnya hari ini.',
        ],
        miss: [
          'Bila pagi terasa terburu-buru, Baginda bisa mengambil jeda lima menit di sore hari untuk menata hati.',
          'Keseimbangan batin dibangun perlahan. Esok pagi kita mulai lagi dengan lembut.',
        ],
        monument:
          'Taman Surau kini menjadi jantung kedamaian kerajaan. Sungguh pencapaian batin yang luar biasa.',
      },
      commander: {
        done: [
          'Ketenangan di awal hari membuat prajurit tetap tangguh saat badai datang. Mantap, Baginda!',
          'Pemimpin yang tenang jauh lebih sulit digoyahkan dibanding pemimpin yang terburu-buru.',
        ],
        miss: [
          'Satu pagi terlewat tidak meruntuhkan taman ini. Besok kita siaga kembali sejak matahari terbit.',
          'Tetap tegak, Baginda. Pengurangan satu poin jauh dari kekalahan.',
        ],
        monument:
          'Benteng fisik dan batin Baginda kini menyatu kuat. Monumen emas ini pantas dikenang sepanjang masa.',
      },
      scientist: {
        done: [
          'Jeda tenang sepuluh menit terbukti menurunkan hormon stres dan menjaga kestabilan fokus seharian.',
          'Kebiasaan jangkar di pagi hari sangat efektif menarik kebiasaan baik lainnya ikut berjalan.',
        ],
        miss: [
          'Jika jadwal pagi berubah, tempelkan kebiasaan ini tepat setelah bangun atau minum air agar lebih mudah teringat.',
          'Data menunjukkan pemulihan cepat jauh lebih penting daripada kesempurnaan tanpa cela.',
        ],
        monument:
          'Enam puluh hari cukup kuat untuk membentuk sirkuit ketenangan yang stabil di otak Baginda.',
      },
    },
  },
];

export const DEMO_EXTRA_CAMPAIGNS: StarterCampaignTemplate[] = [
  {
    habit_text: 'Latihan fisik / lari 30 menit',
    counter_bad_habit: 'Malas bergerak',
    archetype: 'guild',
    lead_advisor: 'commander',
    lore_name: 'Balai Ksatria Nusantara',
    lore_desc:
      'Tiga sesi latihan setiap minggu memperkuat barisan ksatria di sisi utara alun-alun tanpa menekan hari pemulihan tubuh.',
    visual_change_done:
      'Panji merah emas Balai Ksatria berkibar gagah dan warga ikut bersemangat di alun-alun.',
    visual_change_miss:
      'Balai Ksatria agak sepi pekan ini dan pasukan menunggu jadwal berikutnya.',
    target_days: 12,
    progress_days: 5,
    frequency_type: 'weekly',
    interval_days: 1,
    weekly_target: 3,
    daily_target: 1,
    grid_x: 5,
    grid_y: 9,
    days_ago_started: 12,
    evolution_stages: buildDefaultEvolutionStages(
      'guild',
      'Balai Ksatria Nusantara'
    ),
    dialogue_pool: {
      commander: {
        done: [
          'Mantap, Baginda! Satu sesi latihan tercatat dan otot pasukan semakin terlatih.',
          'Tubuh yang tangguh menjaga semangat kerajaan sepanjang pekan.',
        ],
        miss: [
          'Target mingguan belum penuh pekan lalu, namun tidak apa. Hanya mundur satu sesi saja.',
          'Atur ulang jadwal latihan pekan ini agar pemulihan dan tenaga tetap seimbang.',
        ],
        monument:
          'Dua belas sesi latihan tuntas! Balai Ksatria kini berdiri sebagai Monumen Abadi.',
      },
      vizier: {
        done: [
          'Ritme tiga kali sepekan menjaga disiplin tanpa memicu kelelahan.',
          'Energi segar dari latihan terpancar di seluruh alun-alun pasar.',
        ],
        miss: [
          'Jangan terburu-buru mengejar semua sekaligus. Fokus saja pada sesi paling ringan berikutnya.',
          'Langkah yang realistis jauh lebih bertahan lama daripada jadwal yang memaksa.',
        ],
        monument:
          'Keseimbangan latihan dan istirahat kini menjadi teladan bagi seluruh negeri.',
      },
      ustad: {
        done: [
          'Menjaga amanah tubuh dengan olahraga ringan adalah bentuk syukur atas nikmat kesehatan.',
          'Semoga setiap langkah lari membawa kebugaran dan kejernihan pikiran.',
        ],
        miss: [
          'Rehatlah saat memang perlu, lalu niatkan kembali sesi berikutnya dengan hati lapang.',
          'Setiap usaha menjaga raga tetap bernilai kebaikan saat diniatkan dengan tulus.',
        ],
        monument:
          'Alhamdulillah, kebiasaan menjaga stamina ini telah menjadi bagian hidup Baginda.',
      },
      scientist: {
        done: [
          'Latihan aerobik mingguan merangsang fokus dan kestabilan suasana hati sepanjang hari.',
          'Satu sesi lagi selesai, memperkuat kebiasaan berbasis kuota mingguan Baginda.',
        ],
        miss: [
          'Variansi mingguan itu wajar. Siapkan sepatu olahraga di dekat pintu untuk sesi berikutnya.',
          'Sistem kuota Senin sampai Minggu melindungi konsistensi jangka panjang.',
        ],
        monument:
          'Dua belas sesi telah selesai, membangun fondasi kebugaran yang terukur dan lestari.',
      },
    },
  },
];

export function createDemoState(timezone = 'Asia/Jakarta'): KingdomStateResponse {
  const today = getLocalDateString(timezone);
  const currentMonth = getLocalMonthString(timezone);
  const kingdomId = 'demo-kingdom-1';
  const userId = 'demo-user';

  const rawTemplates = [...STARTER_CAMPAIGNS, ...DEMO_EXTRA_CAMPAIGNS];
  const rawCampaigns: Campaign[] = rawTemplates.map((tpl, idx) => ({
    id: `demo-campaign-${idx + 1}`,
    user_id: userId,
    kingdom_id: kingdomId,
    habit_text: tpl.habit_text,
    counter_bad_habit: tpl.counter_bad_habit,
    archetype: tpl.archetype,
    lead_advisor: tpl.lead_advisor,
    lore_name: tpl.lore_name,
    lore_desc: tpl.lore_desc,
    visual_change_done: tpl.visual_change_done,
    visual_change_miss: tpl.visual_change_miss,
    progress_days: tpl.progress_days,
    target_days: tpl.target_days,
    status: 'active',
    dialogue_pool: tpl.dialogue_pool,
    completed_at: null,
    started_at: addDays(today, -tpl.days_ago_started),
    frequency_type: tpl.frequency_type,
    interval_days: tpl.interval_days,
    weekly_target: tpl.weekly_target,
    daily_target: tpl.daily_target,
    grid_x: tpl.grid_x,
    grid_y: tpl.grid_y,
    evolution_stages: tpl.evolution_stages,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  }));

  const monuments: Monument[] = [
    {
      id: 'demo-monument-1',
      user_id: userId,
      kingdom_id: kingdomId,
      campaign_id: 'demo-completed-1',
      lore_name: 'Gudang Emas Kemakmuran',
      habit_text: 'Nabung rutin setiap hari selama 30 hari',
      target_days: 30,
      started_date: addDays(today, -45),
      completed_date: addDays(today, -15),
      slot_id: 'd1_monument_1',
      is_visible_on_map: true,
      grid_x: 9,
      grid_y: 10,
      archetype: 'garden',
      evolution_stages: buildDefaultEvolutionStages(
        'garden',
        'Gudang Emas Kemakmuran'
      ),
      created_at: new Date().toISOString(),
    },
    {
      id: 'demo-monument-2',
      user_id: userId,
      kingdom_id: kingdomId,
      campaign_id: 'demo-completed-2',
      lore_name: 'Menara Langkah Senja',
      habit_text: 'Jalan santai sore 15 menit',
      target_days: 12,
      started_date: addDays(today, -32),
      completed_date: addDays(today, -4),
      slot_id: 'd1_monument_2',
      is_visible_on_map: true,
      grid_x: 10,
      grid_y: 3,
      archetype: 'tower',
      evolution_stages: buildDefaultEvolutionStages(
        'tower',
        'Menara Langkah Senja'
      ),
      created_at: new Date().toISOString(),
    },
  ];

  const campaigns = rawCampaigns.map((c) =>
    hydrateCampaignState(c, [], today, timezone)
  );

  return {
    kingdom: {
      id: kingdomId,
      user_id: userId,
      kingdom_name: 'Kerajaan Majapahit Mini',
      timezone,
      truce_tokens: 3,
      truce_reset_month: currentMonth,
      active_truce_date: null,
      last_rollover_date: today,
    },
    campaigns,
    todayLogs: [],
    recentLogs: [],
    monuments,
    latestCouncilSummary: null,
    today,
    castleLevel: computeCastleLevel(campaigns, monuments),
    rolloverSummary: null,
  };
}
