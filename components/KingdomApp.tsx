'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Crown,
  Landmark,
  LogOut,
  Plus,
  ScrollText,
  Shield,
  Sparkles,
  Swords,
} from 'lucide-react';
import { computeCastleLevel, getLocalDateString, getWeekStartDate } from '@/lib/dates';
import {
  isSfxMuted,
  playDoneSfx,
  playMissSfx,
  playMonumentSfx,
  playTapSfx,
  playTruceSfx,
  setSfxMuted,
} from '@/lib/sfx';
import { createDemoState } from '@/lib/starter-campaigns';
import { createClient } from '@/lib/supabase/client';
import type {
  AdvisorId,
  Campaign,
  CouncilSummaryRow,
  DailyLog,
  DayPhaseMode,
  HabitInterpretation,
  KingdomStateResponse,
  Monument,
  VisualFeedbackEvent,
} from '@/lib/types';
import AddHabitModal from './AddHabitModal';
import ChronicleTab from './ChronicleTab';
import CouncilPanel from './CouncilPanel';
import HabitCard from './HabitCard';
import KingdomCanvas from './KingdomCanvas';

interface KingdomAppProps {
  mode: 'live' | 'demo';
  initialState?: KingdomStateResponse;
  userEmail?: string | null;
}

const DEMO_STORAGE_KEY = 'kerajaan-habit-demo-state-v1';

export default function KingdomApp({
  mode,
  initialState,
  userEmail,
}: KingdomAppProps) {
  const router = useRouter();
  const [state, setState] = useState<KingdomStateResponse>(
    () => initialState ?? createDemoState('Asia/Jakarta')
  );
  const [activeTab, setActiveTab] = useState<'campaigns' | 'chronicle'>('campaigns');
  const [phaseMode, setPhaseMode] = useState<DayPhaseMode>('auto');
  const [selectedAdvisor, setSelectedAdvisor] = useState<AdvisorId>('vizier');
  const [activeEvent, setActiveEvent] = useState<VisualFeedbackEvent | null>(null);
  const [muted, setMuted] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [busyCampaignId, setBusyCampaignId] = useState<string | null>(null);
  const [busyTruce, setBusyTruce] = useState(false);
  const [loadingCouncil, setLoadingCouncil] = useState(false);
  const [bannerError, setBannerError] = useState<string | null>(null);

  useEffect(() => {
    const rafId = window.requestAnimationFrame(() => {
      setMuted(isSfxMuted());
      if (mode === 'demo') {
        try {
          const raw = window.localStorage.getItem(DEMO_STORAGE_KEY);
          if (raw) {
            const parsed = JSON.parse(raw) as KingdomStateResponse;
            if (parsed?.kingdom && Array.isArray(parsed.campaigns)) {
              setState(parsed);
            }
          }
        } catch {
          // ignore corrupted demo storage
        }
      }
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [mode]);

  const persistDemo = useCallback(
    (next: KingdomStateResponse) => {
      if (mode !== 'demo') return;
      try {
        window.localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore quota errors
      }
    },
    [mode]
  );

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    setSfxMuted(next);
  };

  const today = state.today || getLocalDateString(state.kingdom.timezone);
  const isTruceActive = state.kingdom.active_truce_date === today;

  const activeCampaigns = useMemo(
    () => state.campaigns.filter((c) => c.status === 'active'),
    [state.campaigns]
  );

  const todayLogMap = useMemo(() => {
    const map = new Map<string, DailyLog>();
    for (const l of state.todayLogs) {
      map.set(l.campaign_id, l);
    }
    return map;
  }, [state.todayLogs]);

  const completedTodayCount = useMemo(
    () =>
      activeCampaigns.filter((c) => todayLogMap.get(c.id)?.status === 'done')
        .length,
    [activeCampaigns, todayLogMap]
  );

  const handleCheckIn = async (campaign: Campaign, status: 'done' | 'miss') => {
    setBannerError(null);
    setBusyCampaignId(campaign.id);

    try {
      if (mode === 'demo') {
        const finalStatus: DailyLog['status'] =
          status === 'miss' && isTruceActive ? 'truce' : status;
        const newDelta: -1 | 0 | 1 =
          finalStatus === 'done' ? 1 : finalStatus === 'miss' ? -1 : 0;
        const existingLog = todayLogMap.get(campaign.id);
        const oldDelta = existingLog?.delta_days ?? 0;
        const nextProgress = Math.max(
          0,
          Math.min(campaign.target_days, campaign.progress_days + (newDelta - oldDelta))
        );
        const completedNow = nextProgress >= campaign.target_days;

        const updatedCamp: Campaign = {
          ...campaign,
          progress_days: nextProgress,
          status: completedNow ? 'completed' : 'active',
          completed_at: completedNow ? new Date().toISOString() : null,
        };

        const savedLog: DailyLog = {
          id: existingLog?.id ?? `demo-log-${campaign.id}-${today}`,
          user_id: state.kingdom.user_id,
          campaign_id: campaign.id,
          log_date: today,
          status: finalStatus,
          delta_days: newDelta,
        };

        const nextMonuments: Monument[] = completedNow
          ? [
              {
                id: `demo-mon-${campaign.id}`,
                user_id: state.kingdom.user_id,
                kingdom_id: state.kingdom.id,
                campaign_id: campaign.id,
                lore_name: campaign.lore_name,
                habit_text: campaign.habit_text,
                target_days: campaign.target_days,
                completed_date: today,
              },
              ...state.monuments,
            ]
          : state.monuments;

        const nextCampaigns = state.campaigns.map((c) =>
          c.id === campaign.id ? updatedCamp : c
        );
        const nextTodayLogs = [
          ...state.todayLogs.filter((l) => l.campaign_id !== campaign.id),
          savedLog,
        ];
        const nextRecentLogs = [
          ...state.recentLogs.filter(
            (l) => !(l.campaign_id === campaign.id && l.log_date === today)
          ),
          savedLog,
        ];

        const nextState: KingdomStateResponse = {
          ...state,
          campaigns: nextCampaigns,
          todayLogs: nextTodayLogs,
          recentLogs: nextRecentLogs,
          monuments: nextMonuments,
          castleLevel: computeCastleLevel(nextCampaigns, nextMonuments),
        };
        setState(nextState);
        persistDemo(nextState);

        const variantIndex: 0 | 1 = nextProgress % 2 === 0 ? 0 : 1;
        const kind = completedNow
          ? 'monument'
          : finalStatus === 'truce'
            ? 'truce'
            : finalStatus;
        if (kind === 'monument') playMonumentSfx();
        else if (kind === 'done') playDoneSfx();
        else if (kind === 'truce') playTruceSfx();
        else playMissSfx();

        setSelectedAdvisor(campaign.lead_advisor);
        setActiveEvent({
          id: `${Date.now()}-${campaign.id}`,
          kind,
          archetype: completedNow ? 'castle' : campaign.archetype,
          leadAdvisor: campaign.lead_advisor,
          campaignTitle: campaign.habit_text,
          calloutText: completedNow
            ? 'MONUMEN BERDIRI!'
            : kind === 'done'
              ? '+1 HARI!'
              : kind === 'truce'
                ? 'TERLINDUNGI'
                : '-1 HARI',
          statusLine: completedNow
            ? `Kampanye tuntas! Monumen "${campaign.lore_name}" berdiri di pelataran.`
            : kind === 'done'
              ? `${campaign.habit_text} selesai (+1 hari)`
              : kind === 'truce'
                ? `Perisai Gencatan melindungi ${campaign.habit_text} (0 penalti)`
                : `${campaign.habit_text} terlewat (-1 hari, tidak reset ke 0)`,
          visualLine:
            kind === 'miss'
              ? campaign.visual_change_miss
              : campaign.visual_change_done,
          variantIndex,
          dialoguePool: campaign.dialogue_pool,
          timestamp: Date.now(),
        });
        return;
      }

      // Live Supabase API path (zero Gemini calls!)
      const res = await fetch(`/api/habits/${campaign.id}/checkin`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBannerError(data?.error || 'Gagal mencatat progres.');
        return;
      }

      const updatedCamp = data.campaign as Campaign;
      const savedLog = data.todayLog as DailyLog;
      const nextMonuments = data.monuments as Monument[];
      const completedNow = Boolean(data.completedNow);
      const variantIndex: 0 | 1 = data.variantIndex === 1 ? 1 : 0;

      setState((prev) => ({
        ...prev,
        campaigns: prev.campaigns.map((c) =>
          c.id === updatedCamp.id ? updatedCamp : c
        ),
        todayLogs: [
          ...prev.todayLogs.filter((l) => l.campaign_id !== updatedCamp.id),
          savedLog,
        ],
        recentLogs: [
          ...prev.recentLogs.filter(
            (l) => !(l.campaign_id === updatedCamp.id && l.log_date === today)
          ),
          savedLog,
        ],
        monuments: nextMonuments,
        castleLevel: data.castleLevel,
      }));

      const kind = completedNow
        ? 'monument'
        : savedLog.status === 'truce'
          ? 'truce'
          : savedLog.status;
      if (kind === 'monument') playMonumentSfx();
      else if (kind === 'done') playDoneSfx();
      else if (kind === 'truce') playTruceSfx();
      else playMissSfx();

      setSelectedAdvisor(updatedCamp.lead_advisor);
      setActiveEvent({
        id: `${Date.now()}-${updatedCamp.id}`,
        kind,
        archetype: completedNow ? 'castle' : updatedCamp.archetype,
        leadAdvisor: updatedCamp.lead_advisor,
        campaignTitle: updatedCamp.habit_text,
        calloutText: completedNow
          ? 'MONUMEN BERDIRI!'
          : kind === 'done'
            ? '+1 HARI!'
            : kind === 'truce'
              ? 'TERLINDUNGI'
              : '-1 HARI',
        statusLine: completedNow
          ? `Kampanye tuntas! Monumen "${updatedCamp.lore_name}" berdiri di pelataran.`
          : kind === 'done'
            ? `${updatedCamp.habit_text} selesai (+1 hari)`
            : kind === 'truce'
              ? `Perisai Gencatan melindungi ${updatedCamp.habit_text} (0 penalti)`
              : `${updatedCamp.habit_text} terlewat (-1 hari, tidak reset ke 0)`,
        visualLine:
          kind === 'miss'
            ? updatedCamp.visual_change_miss
            : updatedCamp.visual_change_done,
        variantIndex,
        dialoguePool: updatedCamp.dialogue_pool,
        timestamp: Date.now(),
      });
    } catch {
      setBannerError('Gagal terhubung ke server. Silakan coba lagi.');
    } finally {
      setBusyCampaignId(null);
    }
  };

  const handleActivateTruce = async () => {
    if (isTruceActive || state.kingdom.truce_tokens <= 0) return;
    setBannerError(null);
    setBusyTruce(true);

    try {
      if (mode === 'demo') {
        const nextKingdom = {
          ...state.kingdom,
          truce_tokens: Math.max(0, state.kingdom.truce_tokens - 1),
          active_truce_date: today,
        };
        const updatedCamps = state.campaigns.map((camp) => {
          if (camp.status !== 'active') return camp;
          const existing = todayLogMap.get(camp.id);
          if (existing?.status === 'miss' && existing.delta_days === -1) {
            return {
              ...camp,
              progress_days: Math.min(camp.target_days, camp.progress_days + 1),
            };
          }
          return camp;
        });
        const nextTodayLogs = [...state.todayLogs];
        for (const camp of updatedCamps.filter((c) => c.status === 'active')) {
          const idx = nextTodayLogs.findIndex((l) => l.campaign_id === camp.id);
          if (idx >= 0 && nextTodayLogs[idx].status === 'done') continue;
          const truceLog: DailyLog = {
            id: `demo-truce-${camp.id}-${today}`,
            user_id: state.kingdom.user_id,
            campaign_id: camp.id,
            log_date: today,
            status: 'truce',
            delta_days: 0,
          };
          if (idx >= 0) nextTodayLogs[idx] = truceLog;
          else nextTodayLogs.push(truceLog);
        }
        const nextState: KingdomStateResponse = {
          ...state,
          kingdom: nextKingdom,
          campaigns: updatedCamps,
          todayLogs: nextTodayLogs,
        };
        setState(nextState);
        persistDemo(nextState);
        playTruceSfx();
        setSelectedAdvisor('commander');
        setActiveEvent({
          id: `${Date.now()}-truce`,
          kind: 'truce',
          archetype: 'threat',
          leadAdvisor: 'commander',
          campaignTitle: 'Gencatan Senjata Hari Ini',
          calloutText: 'PERISAI AKTIF!',
          statusLine: 'Gencatan Senjata aktif untuk hari ini.',
          visualLine: 'Perisai biru melindungi gerbang selatan dari penalti.',
          variantIndex: 0,
          dialoguePool: state.campaigns[0]?.dialogue_pool ?? ({} as Campaign['dialogue_pool']),
          timestamp: Date.now(),
        });
        return;
      }

      const res = await fetch('/api/kingdom/truce', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) {
        setBannerError(data?.error || 'Gagal mengaktifkan Gencatan.');
        return;
      }

      setState((prev) => ({
        ...prev,
        kingdom: data.kingdom,
        campaigns: data.campaigns,
        todayLogs: data.todayLogs,
      }));
      playTruceSfx();
      setSelectedAdvisor('commander');
      setActiveEvent({
        id: `${Date.now()}-truce`,
        kind: 'truce',
        archetype: 'threat',
        leadAdvisor: 'commander',
        campaignTitle: 'Gencatan Senjata Hari Ini',
        calloutText: 'PERISAI AKTIF!',
        statusLine: 'Gencatan Senjata aktif untuk hari ini.',
        visualLine: 'Perisai biru melindungi gerbang selatan dari penalti.',
        variantIndex: 0,
        dialoguePool: state.campaigns[0]?.dialogue_pool ?? ({} as Campaign['dialogue_pool']),
        timestamp: Date.now(),
      });
    } catch {
      setBannerError('Gagal mengaktifkan Gencatan.');
    } finally {
      setBusyTruce(false);
    }
  };

  const handleCreateHabit = async ({
    habitText,
    targetDays,
    interpretation,
  }: {
    habitText: string;
    targetDays: 30 | 60 | 90;
    interpretation: HabitInterpretation;
  }) => {
    if (mode === 'demo') {
      const created: Campaign = {
        id: `demo-campaign-${Date.now()}`,
        user_id: state.kingdom.user_id,
        kingdom_id: state.kingdom.id,
        habit_text: habitText,
        counter_bad_habit: interpretation.counter_bad_habit,
        archetype: interpretation.archetype,
        lead_advisor: interpretation.lead_advisor,
        lore_name: interpretation.lore_name,
        lore_desc: interpretation.lore_desc,
        visual_change_done: interpretation.visual_change_done,
        visual_change_miss: interpretation.visual_change_miss,
        progress_days: 0,
        target_days: targetDays,
        status: 'active',
        dialogue_pool: interpretation.dialogue_pool,
        completed_at: null,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      const nextCampaigns = [...state.campaigns, created];
      const nextState: KingdomStateResponse = {
        ...state,
        campaigns: nextCampaigns,
        castleLevel: computeCastleLevel(nextCampaigns, state.monuments),
      };
      setState(nextState);
      persistDemo(nextState);
      playDoneSfx();
      setSelectedAdvisor(created.lead_advisor);
      setActiveEvent({
        id: `${Date.now()}-create`,
        kind: 'create',
        archetype: created.archetype,
        leadAdvisor: created.lead_advisor,
        campaignTitle: created.habit_text,
        calloutText: 'KAMPANYE BARU!',
        statusLine: `Kampanye "${created.lore_name}" dimulai.`,
        visualLine: created.visual_change_done,
        variantIndex: 0,
        dialoguePool: created.dialogue_pool,
        timestamp: Date.now(),
      });
      return;
    }

    const res = await fetch('/api/habits', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        habitText,
        targetDays,
        ...interpretation,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data?.error || 'Gagal menyimpan kampanye.');
    }

    const created = data.campaign as Campaign;
    setState((prev) => {
      const nextCampaigns = [...prev.campaigns, created];
      return {
        ...prev,
        campaigns: nextCampaigns,
        castleLevel: computeCastleLevel(nextCampaigns, prev.monuments),
      };
    });
    playDoneSfx();
    setSelectedAdvisor(created.lead_advisor);
    setActiveEvent({
      id: `${Date.now()}-create`,
      kind: 'create',
      archetype: created.archetype,
      leadAdvisor: created.lead_advisor,
      campaignTitle: created.habit_text,
      calloutText: 'KAMPANYE BARU!',
      statusLine: `Kampanye "${created.lore_name}" dimulai.`,
      visualLine: created.visual_change_done,
      variantIndex: 0,
      dialoguePool: created.dialogue_pool,
      timestamp: Date.now(),
    });
  };

  const handleArchiveCampaign = async (campaign: Campaign) => {
    setBusyCampaignId(campaign.id);
    try {
      if (mode === 'demo') {
        const nextCampaigns = state.campaigns.map((c) =>
          c.id === campaign.id ? { ...c, status: 'archived' as const } : c
        );
        const nextState = {
          ...state,
          campaigns: nextCampaigns,
          castleLevel: computeCastleLevel(nextCampaigns, state.monuments),
        };
        setState(nextState);
        persistDemo(nextState);
        return;
      }

      const res = await fetch(`/api/habits/${campaign.id}`, {
        method: 'DELETE',
      });
      if (!res.ok) {
        setBannerError('Gagal mengarsipkan kampanye.');
        return;
      }
      setState((prev) => {
        const nextCampaigns = prev.campaigns.filter((c) => c.id !== campaign.id);
        return {
          ...prev,
          campaigns: nextCampaigns,
          castleLevel: computeCastleLevel(nextCampaigns, prev.monuments),
        };
      });
    } finally {
      setBusyCampaignId(null);
    }
  };

  const handleGenerateCouncil = async (forceRefresh = false) => {
    setLoadingCouncil(true);
    setBannerError(null);
    try {
      if (mode === 'demo') {
        const done = state.recentLogs.filter((l) => l.status === 'done').length;
        const miss = state.recentLogs.filter((l) => l.status === 'miss').length;
        const truce = state.recentLogs.filter((l) => l.status === 'truce').length;
        const mockRow: CouncilSummaryRow = {
          id: `demo-council-${Date.now()}`,
          user_id: state.kingdom.user_id,
          kingdom_id: state.kingdom.id,
          week_start: getWeekStartDate(today),
          summary_json: {
            headline:
              done > 0
                ? `Pekan ini ${done} aksi baik menjaga kerajaan tetap terang dan tenang.`
                : 'Semua penasihat siap menemani langkah pertama pekan ini.',
            focus_recommendation:
              'Pertahankan satu kebiasaan kecil sebelum tengah hari agar momentum makin ringan.',
            stats: {
              done,
              miss,
              truce,
              active_campaigns: activeCampaigns.length,
            },
            perspectives: {
              vizier: `Ritme kerajaan terasa stabil dengan ${done} catatan selesai. Langkah kecil yang tenang jauh lebih bertahan lama.`,
              commander: `Benteng terjaga baik pekan ini. Pastikan jam tidur cukup agar pasukan siap menghadapi pekan depan.`,
              ustad: `Syukuri setiap ikhtiar baik yang telah terlaksana, dan jangan ragu memakai Gencatan saat tubuh butuh rehat.`,
              scientist: `Rasio tercatat ${done} selesai dan ${miss} terlewat. Atur pemicu sederhana di pagi hari agar keputusan terasa lebih ringan.`,
            },
          },
        };
        const nextState = { ...state, latestCouncilSummary: mockRow };
        setState(nextState);
        persistDemo(nextState);
        return;
      }

      const res = await fetch('/api/kingdom/council', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ forceRefresh }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBannerError(data?.error || 'Gagal memuat sidang dewan.');
        return;
      }
      setState((prev) => ({
        ...prev,
        latestCouncilSummary: data.summary as CouncilSummaryRow,
      }));
    } catch {
      setBannerError('Gagal menyusun sidang mingguan.');
    } finally {
      setLoadingCouncil(false);
    }
  };

  const handleSignOut = async () => {
    const supabase = createClient();
    await supabase.auth.signOut({ scope: 'local' });
    router.push('/login');
    router.refresh();
  };

  return (
    <div className="mx-auto min-h-dvh max-w-6xl px-3 pt-2.5 pb-12 sm:px-4">
      {/* Compact Header */}
      <header className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl border-2 border-[#7a5435] bg-[#5c3a21] text-amber-200 shadow-sm">
            <Crown className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-base font-extrabold leading-tight text-[#332318] sm:text-lg">
                Kerajaan Habit
              </h1>
              {mode === 'demo' && (
                <span className="rounded-full border border-amber-400 bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-900">
                  Mode Demo
                </span>
              )}
            </div>
            <p className="text-[11px] text-[#70553c]">
              {state.kingdom.kingdom_name} · {completedTodayCount}/{activeCampaigns.length} selesai hari ini
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {mode === 'demo' ? (
            <Link
              href="/login"
              className="rounded-xl border border-[#cfa978] bg-[#fffaf0] px-3 py-1.5 text-xs font-bold text-[#5c3a21] hover:bg-[#f5eada]"
            >
              Masuk / Simpan Progres
            </Link>
          ) : (
            <div className="flex items-center gap-2">
              {userEmail && (
                <span className="hidden text-[11px] font-medium text-[#70553c] sm:inline">
                  {userEmail}
                </span>
              )}
              <button
                type="button"
                onClick={handleSignOut}
                className="inline-flex items-center gap-1 rounded-xl border border-[#d6c2a5] bg-[#fffaf0] px-2.5 py-1.5 text-xs font-bold text-[#5c3a21] hover:bg-[#f2e5d0]"
              >
                <LogOut className="h-3.5 w-3.5" />
                Keluar
              </button>
            </div>
          )}
        </div>
      </header>

      {/* Lazy Rollover Notice */}
      {state.rolloverSummary && (
        <div className="mb-3 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-950">
          <strong>Selamat datang kembali, Baginda!</strong> Selama{' '}
          {state.rolloverSummary.skippedDays} hari terakhir, sistem membatasi
          penalti maksimal <strong>-3 hari per kampanye</strong> (total -
          {state.rolloverSummary.appliedPenaltyDays} hari) agar progres kerajaan
          tetap terjaga.
          {state.rolloverSummary.truceProtectedDays > 0 && (
            <>
              {' '}
              Perisai Gencatan melindungi {state.rolloverSummary.truceProtectedDays}{' '}
              catatan.
            </>
          )}
        </div>
      )}

      {bannerError && (
        <div className="mb-3 rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-800">
          {bannerError}
        </div>
      )}

      {/* CRITICAL STICKY TWO-COLUMN LAYOUT */}
      <main className="grid grid-cols-1 gap-3.5 lg:grid-cols-12 lg:items-start">
        {/* Mobile: sticky canvas sits cleanly on top while Council & Habits scroll underneath.
            Desktop: entire left column (canvas + council) stays sticky. */}
        <div className="contents lg:sticky lg:top-3 lg:col-span-7 lg:flex lg:flex-col lg:gap-3.5">
          <div className="sticky top-0 z-30 -mx-3 bg-[#f6efe2]/95 px-3 pt-2 pb-1 backdrop-blur-sm sm:-mx-4 sm:px-4 lg:static lg:mx-0 lg:bg-transparent lg:p-0 lg:backdrop-blur-none">
            <KingdomCanvas
              campaigns={state.campaigns}
              todayLogs={state.todayLogs}
              monuments={state.monuments}
              castleLevel={state.castleLevel}
              isTruceActive={isTruceActive}
              timezone={state.kingdom.timezone}
              phaseMode={phaseMode}
              onPhaseModeChange={(m) => {
                playTapSfx();
                setPhaseMode(m);
              }}
              muted={muted}
              onToggleMute={toggleMute}
              activeEvent={activeEvent}
            />
          </div>

          <div className="mt-1 lg:mt-0">
            <CouncilPanel
              selectedAdvisor={selectedAdvisor}
              onSelectAdvisor={(id) => {
                playTapSfx();
                setSelectedAdvisor(id);
              }}
              activeEvent={activeEvent}
            />
          </div>
        </div>

        {/* Right scrolling column */}
        <div className="space-y-3.5 lg:col-span-5">
          {/* Truce Mode Control Card */}
          <div
            className={`wood-card flex flex-wrap items-center justify-between gap-2.5 rounded-2xl p-3 ${
              isTruceActive ? 'border-sky-400 bg-sky-50/70' : ''
            }`}
          >
            <div className="flex items-center gap-2.5">
              <div
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${
                  isTruceActive
                    ? 'border-sky-400 bg-sky-100 text-sky-800'
                    : 'border-[#d4bc98] bg-[#f4ead8] text-[#5c3a21]'
                }`}
              >
                <Shield className="h-4.5 w-4.5" />
              </div>
              <div>
                <p className="text-xs font-extrabold text-[#332318]">
                  Gencatan Senjata
                </p>
                <p className="text-[11px] text-[#6d523a]">
                  Sisa{' '}
                  <strong className="font-pixel text-[10px] text-[#332318]">
                    {state.kingdom.truce_tokens}/3
                  </strong>{' '}
                  token bulan ini
                </p>
              </div>
            </div>

            <button
              type="button"
              id="activate-truce-btn"
              disabled={busyTruce || isTruceActive || state.kingdom.truce_tokens <= 0}
              onClick={handleActivateTruce}
              className={`wood-button rounded-xl px-3 py-1.5 text-xs font-bold transition disabled:opacity-60 ${
                isTruceActive
                  ? 'border border-sky-500 bg-sky-600 text-white'
                  : 'border border-sky-700 bg-[#1d4ed8] text-white hover:bg-[#1e40af]'
              }`}
            >
              {isTruceActive ? 'Aktif Hari Ini' : 'Aktifkan Perisai'}
            </button>
          </div>

          {/* Tabs: Kampanye vs Kronik */}
          <div className="grid grid-cols-2 gap-1.5 rounded-2xl border border-[#d8c3a5] bg-[#efe3cf] p-1">
            <button
              type="button"
              id="tab-campaigns"
              onClick={() => setActiveTab('campaigns')}
              className={`flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition ${
                activeTab === 'campaigns'
                  ? 'bg-[#fffdf8] text-[#332318] shadow-sm'
                  : 'text-[#6c5037] hover:text-[#332318]'
              }`}
            >
              <Swords className="h-3.5 w-3.5" />
              Kampanye ({activeCampaigns.length})
            </button>
            <button
              type="button"
              id="tab-chronicle"
              onClick={() => setActiveTab('chronicle')}
              className={`flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition ${
                activeTab === 'chronicle'
                  ? 'bg-[#fffdf8] text-[#332318] shadow-sm'
                  : 'text-[#6c5037] hover:text-[#332318]'
              }`}
            >
              <ScrollText className="h-3.5 w-3.5" />
              Kronik ({state.monuments.length})
            </button>
          </div>

          {activeTab === 'campaigns' ? (
            <div className="space-y-3">
              <button
                type="button"
                id="open-add-habit-btn"
                onClick={() => setModalOpen(true)}
                className="wood-button flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-amber-800 bg-[#b45309] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#994507]"
              >
                <Plus className="h-4 w-4" />
                Tambah Kebiasaan Baru
              </button>

              {activeCampaigns.length === 0 ? (
                <div className="wood-card rounded-2xl p-6 text-center">
                  <Sparkles className="mx-auto h-7 w-7 text-amber-600" />
                  <p className="mt-2 text-sm font-bold text-[#332318]">
                    Belum ada kampanye aktif
                  </p>
                  <p className="mt-1 text-xs text-[#6f533a]">
                    Tambahkan satu kebiasaan kecil untuk menghidupkan kembali
                    wilayah kerajaan.
                  </p>
                </div>
              ) : (
                activeCampaigns.map((camp) => (
                  <HabitCard
                    key={camp.id}
                    campaign={camp}
                    todayLog={todayLogMap.get(camp.id)}
                    isTruceActive={isTruceActive}
                    busy={busyCampaignId === camp.id}
                    onCheckIn={handleCheckIn}
                    onArchive={handleArchiveCampaign}
                  />
                ))
              )}

              {/* Quick peek of monuments */}
              {state.monuments.length > 0 && (
                <button
                  type="button"
                  onClick={() => setActiveTab('chronicle')}
                  className="flex w-full items-center justify-between rounded-2xl border border-amber-300 bg-amber-50/80 px-3.5 py-2.5 text-left text-xs font-bold text-amber-950 transition hover:bg-amber-100/80"
                >
                  <span className="flex items-center gap-2">
                    <Landmark className="h-4 w-4 text-amber-700" />
                    {state.monuments.length} Monumen Sejarah berdiri di pelataran
                  </span>
                  <span className="text-[11px] underline">Lihat Kronik</span>
                </button>
              )}
            </div>
          ) : (
            <ChronicleTab
              monuments={state.monuments}
              latestCouncilSummary={state.latestCouncilSummary}
              loadingCouncil={loadingCouncil}
              onGenerateCouncil={handleGenerateCouncil}
            />
          )}
        </div>
      </main>

      <AddHabitModal
        open={modalOpen}
        mode={mode}
        onClose={() => setModalOpen(false)}
        onConfirm={handleCreateHabit}
      />
    </div>
  );
}
