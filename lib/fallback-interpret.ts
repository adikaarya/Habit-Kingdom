import type { AdvisorId, Archetype, HabitInterpretation } from './types';

export function buildFallbackInterpretation(
  habitText: string,
  targetDays: 30 | 60 | 90
): HabitInterpretation {
  const lower = habitText.toLowerCase();

  let archetype: Archetype = 'garden';
  let lead_advisor: AdvisorId = 'vizier';
  let counter_bad_habit: string | null = null;
  let lore_name = 'Taman Kebiasaan Nusantara';
  let lore_desc =
    'Kebiasaan baik ini dirawat perlahan di pelataran kerajaan agar seluruh rakyat merasakan keteduhannya.';
  let visual_change_done =
    'Cahaya hangat menyinari sudut taman dan warga bersorak gembira.';
  let visual_change_miss =
    'Kabut tipis sempat menyelimuti sudut taman sebelum esok tiba.';

  if (/(tidur|begadang|malam|layar|hp|ponsel|scroll)/.test(lower)) {
    archetype = 'threat';
    lead_advisor = 'commander';
    counter_bad_habit = lower.includes('tidur') ? 'Begadang' : 'Kebiasaan malam kurang sehat';
    lore_name = 'Hantu Begadang Gerbang Selatan';
    lore_desc =
      'Bayangan ungu selalu menguji ketahanan gerbang saat malam tiba. Menjaga kebiasaan ini mengusir ancaman dari kerajaan.';
    visual_change_done =
      'Obor gerbang selatan menyala terang dan bayangan ungu mundur menjauh.';
    visual_change_miss =
      'Bayangan ungu mendekati gerbang sementara warga terlihat mengantuk.';
  } else if (/(olahraga|lari|jalan|push ?up|gym|fitness|stretching|air|makan|sehat)/.test(lower)) {
    archetype = 'guild';
    lead_advisor = 'commander';
    counter_bad_habit = 'Malas bergerak';
    lore_name = 'Barak Ketangguhan Nusantara';
    lore_desc =
      'Latihan rutin memperkuat barisan pengawal di sayap barat dan menaikkan panji merah kerajaan.';
    visual_change_done =
      'Panji merah barak berkibar gagah dan pasukan berlatih dengan penuh tenaga.';
    visual_change_miss =
      'Barak barat agak sepi hari ini dan pasukan menunggu arahan Baginda esok.';
  } else if (/(baca|belajar|coding|tulis|jurnal|buku|riset|bahasa|kursus|fokus)/.test(lower)) {
    archetype = 'tower';
    lead_advisor = 'scientist';
    counter_bad_habit = 'Distraksi tanpa arah';
    lore_name = 'Menara Cendekia Barat';
    lore_desc =
      'Setiap hari konsisten menambah satu susunan batu bata di menara pengetahuan milik kerajaan.';
    visual_change_done =
      'Jendela menara barat berpendar hangat dan menara tumbuh makin tinggi.';
    visual_change_miss =
      'Lentera menara meredup sejenak menunggu lembar pengetahuan esok hari.';
  } else if (/(dzikir|sholat|shalat|mengaji|quran|doa|sedekah|syukur|ibadah|puasa|refleksi|meditasi)/.test(lower)) {
    archetype = 'garden';
    lead_advisor = 'ustad';
    counter_bad_habit = 'Hati tergesa-gesa';
    lore_name = 'Taman Surau Teduh';
    lore_desc =
      'Amalan tenang ini menyirami taman dan surau di sisi timur sehingga kerajaan selalu dipenuhi kedamaian.';
    visual_change_done =
      'Bunga baru bermekaran di sekitar surau dan sinar pagi terasa makin hangat.';
    visual_change_miss =
      'Halaman surau tetap teduh, hanya menunggu sapaan tenang Baginda esok.';
  } else if (/(bersih|rapi|kamar|meja|hemat|catat|keuangan|rokok|gula|kopi|medsos)/.test(lower)) {
    archetype = 'fog';
    lead_advisor = 'vizier';
    counter_bad_habit = 'Kebiasaan menunda';
    lore_name = 'Kabut Tepian Sungai Timur';
    lore_desc =
      'Kabut tipis di tepi sungai perlahan menghilang setiap kali Baginda merapikan kebiasaan ini.';
    visual_change_done =
      'Angin hangat menyapu kabut ungu hingga air sungai berkilau jernih.';
    visual_change_miss =
      'Kabut tipis sempat berkumpul lagi di tepian sungai timur.';
  }

  return {
    archetype,
    lead_advisor,
    lore_name,
    lore_desc,
    counter_bad_habit,
    visual_change_done,
    visual_change_miss,
    dialogue_pool: {
      vizier: {
        done: [
          `Langkah mantap untuk "${habitText}". Ketekunan tenang selalu membuahkan hasil terbaik.`,
          'Dewan istana ikut lega melihat progres Baginda terus bertumbuh dengan seimbang.',
        ],
        miss: [
          'Tidak apa jika hari ini meleset. Kita hanya mundur satu hari dan tidak pernah mengulang dari nol.',
          'Esok masih terbuka lebar. Ambil napas sejenak lalu lanjutkan dengan langkah kecil.',
        ],
        monument: `Kampanye ${targetDays} hari telah tuntas! Monumen "${lore_name}" kini berdiri abadi di pelataran.`,
      },
      commander: {
        done: [
          'Bagus sekali, Baginda! Disiplin kecil seperti ini membuat benteng kerajaan semakin kokoh.',
          'Warga langsung bersorak melihat kekuatan tekad Baginda hari ini.',
        ],
        miss: [
          'Satu celah bukan kekalahan. Besok kita rapatkan barisan lagi agar tetap kuat.',
          'Tenaga terkadang naik turun, itu wajar. Jaga ritme dan bangkit lagi besok.',
        ],
        monument: `Benteng kini makin perkasa setelah ${targetDays} hari perjuangan tanpa menyerah.`,
      },
      ustad: {
        done: [
          'Alhamdulillah, ikhtiar baik hari ini membawa keberkahan dan ketenangan bagi hati.',
          'Amalan kecil yang dijaga terus-menerus jauh lebih indah nilainya.',
        ],
        miss: [
          'Mari mulai kembali esok dengan hati lapang. Allah menyukai proses yang tulus dan sabar.',
          'Jangan berlarut menyesali hari yang lewat, cukup perbaiki niat untuk hari berikutnya.',
        ],
        monument: `Semoga keberhasilan ${targetDays} hari ini menjadi awal kebaikan yang terus mengalir.`,
      },
      scientist: {
        done: [
          'Sinyal penguatan kebiasaan tercatat kuat hari ini. Otak Baginda makin terbiasa menjalaninya.',
          'Konsistensi kecil menghemat banyak energi mental dibanding mengandalkan tekad mendadak.',
        ],
        miss: [
          'Secara statistik satu hari terlewat tidak merusak pola besar. Fokus saja kembali besok.',
          'Coba perkecil hambatan pertama agar besok jauh lebih mudah untuk langsung memulai.',
        ],
        monument: `Data ${targetDays} hari membuktikan pola baru ini telah terpatri rapi dalam keseharian Baginda.`,
      },
    },
    source: 'fallback',
  };
}
