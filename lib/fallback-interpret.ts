import { sanitizeIndonesianText } from './dates';
import type {
  AdvisorId,
  Archetype,
  FrequencyType,
  HabitInterpretation,
} from './types';

export function buildDefaultEvolutionStages(
  archetype: Archetype,
  loreName: string
): string[] {
  switch (archetype) {
    case 'threat':
      return [
        'Tiga bayangan Sleepwalker mengintai rapat di gerbang selatan.',
        'Lentera pos jaga mulai menyala mengusir kabut terluar.',
        'Obor kembar gerbang menyala hangat menjaga alun-alun.',
        'Dinding batu gerbang diperkuat dan bayangan mulai mundur.',
        'Peti perbekalan jaga muncul rapi di halaman gerbang.',
        'Rakyat chibi kembali tenang melintas dekat gerbang selatan.',
        'Menara gerbang beraksen emas mengusir dua bayangan ungu.',
        'Panji pelindung kerajaan berkibar gagah di atas gerbang.',
        'Partikel kilau emas melayang tipis mengunci sisa ancaman.',
        `Monumen Abadi ${loreName} bersinar emas menjaga malam selamanya.`,
      ].map((s) => sanitizeIndonesianText(s));
    case 'fog':
      return [
        'Kabut ungu pekat menyelimuti tepi sungai dan gerbang timur.',
        'Dua lentera bambu mulai menembus kabut tipis pagi.',
        'Papan penunjuk kayu dan pelita hangat terpasang rapi.',
        'Dermaga batu kokoh berdiri di pinggir aliran sungai.',
        'Peti arsip dan perahu kayu kecil bersandar tertib.',
        'Rakyat chibi mulai ramai beraktivitas di tepi sungai.',
        'Lentera batu beraksen emas menyapu bersih sebagian besar kabut.',
        'Panji kerajaan berkibar cerah di atas pos pengamat sungai.',
        'Kilau cahaya lembut melayang di atas air sungai jernih.',
        `Monumen Abadi ${loreName} bersinar terang tanpa kabut selamanya.`,
      ].map((s) => sanitizeIndonesianText(s));
    case 'tower':
      return [
        'Pondok baca kayu sederhana berdiri dengan meja kosong.',
        'Tumpukan buku dan gulungan pertama tersusun di sudut ruangan.',
        'Lentera baca hangat dan atap sirap mulai aktif menyala.',
        'Dinding kayu ditingkatkan menjadi menara batu kokoh.',
        'Peti manuskrip dan rak bintang muncul di halaman depan.',
        'Rakyat chibi sering mampir belajar di pelataran menara.',
        'Kubah menara beraksen emas berkilau di atas bukit.',
        'Panji cendekia kerajaan berkibar tinggi di puncak menara.',
        'Partikel kilau pengetahuan melayang halus mengelilingi menara.',
        `Monumen Abadi ${loreName} bersinar emas menjadi mercusuar ilmu.`,
      ].map((s) => sanitizeIndonesianText(s));
    case 'guild':
      return [
        'Pos latihan kayu sederhana dengan satu boneka jerami.',
        'Rak perisai kayu dan senjata latihan pertama terpasang.',
        'Obor hangat menyala dan atap barak diperkuat.',
        'Balai ksatria berdinding batu kokoh mulai berdiri.',
        'Peti perlengkapan dan bendera kecil menghiasi halaman barak.',
        'Rakyat chibi dan pengawal aktif berlatih bersama di plaza.',
        'Genteng dan lambang perisai beraksen emas terpasang megah.',
        'Panji merah emas kerajaan berkibar gagah di tiang tinggi.',
        'Kilau semangat emas melayang hangat di sekitar balai.',
        `Monumen Abadi ${loreName} bersinar emas lambang ketangguhan sejati.`,
      ].map((s) => sanitizeIndonesianText(s));
    case 'garden':
    default:
      return [
        'Surau kayu kecil berdiri tenang dengan halaman tanah lapang.',
        'Bibit melati dan tanaman herbal pertama mulai tumbuh rapi.',
        'Lentera gantung hangat dan atap joglo kecil menyala.',
        'Fondasi batu dan jalan setapak surau selesai ditata.',
        'Kolam bunga dan keranjang hasil kebun muncul di depan.',
        'Rakyat chibi gemar duduk teduh dan mampir di taman.',
        'Atap bertingkat dan ukiran surau beraksen emas berkilau.',
        'Panji kedamaian kerajaan berkibar lembut di sudut taman.',
        'Partikel kilau embun emas melayang di atas pepohonan.',
        `Monumen Abadi ${loreName} bersinar emas meneduhkan seluruh kerajaan.`,
      ].map((s) => sanitizeIndonesianText(s));
  }
}

export function buildFallbackInterpretation(
  habitText: string,
  targetPoints: number,
  frequencyType: FrequencyType = 'daily',
  intervalDays = 1,
  weeklyTarget = 1
): HabitInterpretation {
  const lower = habitText.toLowerCase();
  const unit = frequencyType === 'daily' ? 'hari' : 'sesi';
  const freqHint =
    frequencyType === 'every_n_days'
      ? `tiap ${intervalDays} hari`
      : frequencyType === 'weekly'
        ? `${weeklyTarget}x seminggu`
        : 'setiap hari';

  let archetype: Archetype = 'garden';
  let lead_advisor: AdvisorId = 'vizier';
  let counter_bad_habit: string | null = null;
  let lore_name = 'Taman Kebiasaan Nusantara';
  let lore_desc =
    `Kebiasaan ${freqHint} ini dirawat perlahan di pelataran kerajaan agar seluruh rakyat merasakan keteduhannya.`;
  let visual_change_done =
    'Cahaya hangat menyinari sudut taman dan warga bersorak gembira.';
  let visual_change_miss =
    'Kabut tipis sempat menyelimuti sudut taman sebelum siklus berikutnya tiba.';

  if (/(tidur|begadang|malam|layar|hp|ponsel|scroll)/.test(lower)) {
    archetype = 'threat';
    lead_advisor = 'commander';
    counter_bad_habit = lower.includes('tidur')
      ? 'Begadang'
      : 'Kebiasaan malam kurang sehat';
    lore_name = 'Wabah Sleepwalker Gerbang';
    lore_desc =
      'Bayangan ungu selalu menguji ketahanan gerbang selatan saat malam tiba. Menjaga kebiasaan ini mengusir ancaman dari kerajaan.';
    visual_change_done =
      'Obor gerbang selatan menyala terang dan bayangan ungu mundur menjauh.';
    visual_change_miss =
      'Bayangan ungu mendekati gerbang sementara warga terlihat mengantuk.';
  } else if (
    /(olahraga|lari|jalan|push ?up|gym|fitness|stretching|air|makan|sehat)/.test(
      lower
    )
  ) {
    archetype = 'guild';
    lead_advisor = 'commander';
    counter_bad_habit = 'Malas bergerak';
    lore_name = 'Balai Ketangguhan Nusantara';
    lore_desc =
      `Latihan rutin (${freqHint}) memperkuat barisan ksatria di utara alun-alun dan menaikkan panji merah emas kerajaan.`;
    visual_change_done =
      'Panji merah barak berkibar gagah dan warga ikut bersemangat di alun-alun.';
    visual_change_miss =
      'Balai ksatria agak sepi kali ini dan pasukan menunggu arahan Baginda berikutnya.';
  } else if (
    /(baca|belajar|coding|tulis|jurnal|buku|riset|bahasa|kursus|fokus)/.test(
      lower
    )
  ) {
    archetype = 'tower';
    lead_advisor = 'scientist';
    counter_bad_habit = 'Distraksi tanpa arah';
    lore_name = 'Menara Cendekia Timur';
    lore_desc =
      `Setiap ${unit} tuntas menambah satu susunan batu bata di menara pengetahuan milik kerajaan.`;
    visual_change_done =
      'Jendela menara timur berpendar hangat dan menara tumbuh makin tinggi.';
    visual_change_miss =
      'Lentera menara meredup sejenak menunggu lembar pengetahuan berikutnya.';
  } else if (
    /(dzikir|sholat|shalat|mengaji|quran|doa|sedekah|syukur|ibadah|puasa|refleksi|meditasi)/.test(
      lower
    )
  ) {
    archetype = 'garden';
    lead_advisor = 'ustad';
    counter_bad_habit = 'Hati tergesa-gesa';
    lore_name = 'Taman Surau Teduh';
    lore_desc =
      'Amalan tenang ini menyirami taman dan surau di sisi barat sehingga kerajaan selalu dipenuhi kedamaian.';
    visual_change_done =
      'Bunga baru bermekaran di sekitar surau dan sinar terasa makin hangat.';
    visual_change_miss =
      'Halaman surau tetap teduh, hanya menunggu sapaan tenang Baginda berikutnya.';
  } else if (
    /(nabung|tabung|emas|hemat|keuangan|uang|invest)/.test(lower)
  ) {
    archetype = 'garden';
    lead_advisor = 'vizier';
    counter_bad_habit = 'Belanja impulsif';
    lore_name = 'Gudang Emas Kerajaan';
    lore_desc =
      'Setiap kali Baginda menyisihkan harta dengan disiplin, Gudang Emas kerajaan makin berkilau dan makmur.';
    visual_change_done =
      'Koin emas baru berkilau di peti Gudang Emas dan rakyat ikut merasa sejahtera.';
    visual_change_miss =
      'Gudang Emas tampak tenang menunggu setoran berikutnya dari Baginda.';
  } else if (
    /(bersih|rapi|kamar|meja|catat|rokok|gula|kopi|medsos)/.test(lower)
  ) {
    archetype = 'fog';
    lead_advisor = 'vizier';
    counter_bad_habit = 'Kebiasaan menunda';
    lore_name = 'Kabut Waktu Gerbang Timur';
    lore_desc =
      'Kabut tipis di gerbang timur perlahan menghilang setiap kali Baginda menuntaskan kebiasaan ini.';
    visual_change_done =
      'Angin hangat menyapu kabut ungu hingga aliran sungai berkilau jernih.';
    visual_change_miss =
      'Kabut tipis sempat berkumpul lagi di dekat gerbang dan sungai.';
  }

  return {
    archetype,
    lead_advisor,
    lore_name,
    lore_desc,
    counter_bad_habit,
    visual_change_done,
    visual_change_miss,
    evolution_stages: buildDefaultEvolutionStages(archetype, lore_name),
    dialogue_pool: {
      vizier: {
        done: [
          `Langkah mantap untuk "${habitText}". Ketekunan tenang selalu membuahkan hasil terbaik.`,
          'Dewan istana ikut lega melihat progres Baginda terus bertumbuh dengan seimbang.',
        ],
        miss: [
          'Tidak apa jika siklus ini meleset. Kita hanya mundur satu poin dan tidak pernah mengulang dari nol.',
          'Kesempatan berikutnya masih terbuka lebar. Ambil napas sejenak lalu lanjutkan dengan langkah kecil.',
        ],
        monument: `Kampanye ${targetPoints} ${unit} telah tuntas! Monumen "${lore_name}" kini berdiri abadi di pelataran.`,
      },
      commander: {
        done: [
          'Bagus sekali, Baginda! Disiplin kecil seperti ini membuat benteng kerajaan semakin kokoh.',
          'Warga langsung bersorak melihat kekuatan tekad Baginda kali ini.',
        ],
        miss: [
          'Satu celah bukan kekalahan. Di siklus berikutnya kita rapatkan barisan lagi agar tetap kuat.',
          'Tenaga terkadang naik turun, itu wajar. Jaga ritme dan bangkit lagi bersama pasukan.',
        ],
        monument: `Benteng kini makin perkasa setelah ${targetPoints} ${unit} perjuangan tanpa menyerah.`,
      },
      ustad: {
        done: [
          'Alhamdulillah, ikhtiar baik ini membawa keberkahan dan ketenangan bagi hati.',
          'Amalan kecil yang dijaga terus-menerus jauh lebih indah nilainya.',
        ],
        miss: [
          'Mari mulai kembali dengan hati lapang. Allah menyukai proses yang tulus dan sabar.',
          'Jangan berlarut menyesali yang lewat, cukup perbaiki niat untuk kesempatan berikutnya.',
        ],
        monument: `Semoga keberhasilan ${targetPoints} ${unit} ini menjadi awal kebaikan yang terus mengalir.`,
      },
      scientist: {
        done: [
          'Sinyal penguatan kebiasaan tercatat kuat. Otak Baginda makin terbiasa menjalaninya.',
          'Konsistensi kecil menghemat banyak energi mental dibanding mengandalkan tekad mendadak.',
        ],
        miss: [
          'Secara statistik satu poin terlewat tidak merusak pola besar. Fokus saja kembali pada jadwal berikut.',
          'Coba perkecil hambatan pertama agar lebih mudah untuk langsung memulai lagi.',
        ],
        monument: `Data ${targetPoints} ${unit} membuktikan pola baru ini telah terpatri rapi dalam keseharian Baginda.`,
      },
    },
    source: 'fallback',
  };
}
