'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Calendar,
  Crown,
  Landmark,
  LogOut,
  Plus,
  ScrollText,
  Shield,
  Sparkles,
  Swords,
} from 'lucide-react';
import {
  allocateMonumentSlot,
  computeCastleLevel,
  computeVisualStage,
  formatIndonesianHeaderDate,
  getCampaignCycleWindow,
  getCampaignStartDate,
  getLocalDateString,
  getRunningDayNumber,
  getWeekStartDate,
  hydrateCampaignState,
} from '@/lib/dates';
import {
  isSfxMuted,
  playDoneSfx,
  playMissSfx,
  playMonumentSfx,
  playStageUpSfx,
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
  KingdomStateResponse,
  Monument,
  VisualFeedbackEvent,
} from '@/lib/types';
import AddHabitModal, { type CreateHabitConfirmPayload } from './AddHabitModal';
import ChronicleTab from './ChronicleTab';
import CouncilPanel from './CouncilPanel';
import HabitCard from './HabitCard';
import KingdomCanvas from './KingdomCanvas';

interface KingdomAppProps {
  mode: 'live' | 'demo';
  initialState?: KingdomStateResponse;
  userEmail?: string | null;
}

const DEMO_STORAGE_KEY = 'kerajaan-habit-demo-state-v1_1';

function normalizeDemoState(
  raw: KingdomStateResponse
): KingdomStateResponse {
  const timezone = raw.kingdom?.timezone || 'Asia/Jakarta';
  const currentToday = getLocalDateString(timezone);

  const allLogs = Array.isArray(raw.recentLogs) ? raw.recentLogs : [];
  const storedTodayLogs = Array.isArray(raw.todayLogs) ? raw.todayLogs : [];

  // Merge logs uniquely by campaign_id + log_date so refresh never loses locks
  const logMap = new Map<string, DailyLog>();
  for (const l of [...allLogs, ...storedTodayLogs]) {
    if (!l?.campaign_id || !l?.log_date) continue;
    logMap.set(`${l.campaign_id}:${l.log_date.slice(0, 10)}`, {
      ...l,
      log_date: l.log_date.slice(0, 10),
    });
  }
  const mergedLogs = Array.from(logMap.values());
  const todayLogs = mergedLogs.filter((l) => l.log_date === currentToday);

  const monuments: Monument[] = Array.isArray(raw.monuments)
    ? raw.monuments.map((m, idx) => ({
        ...m,
        started_date: m.started_date ?? null,
        is_visible_on_map:
          typeof m.is_visible_on_map === 'boolean' ? m.is_visible_on_map : true,
        slot_id:
          m.slot_id !== undefined
            ? m.slot_id
            : idx < 3
              ? `d1_monument_${idx + 1}`
              : null,
      }))
    : [];

  const campaigns = raw.campaigns.map((camp) =>
    hydrateCampaignState(
      camp,
      mergedLogs.filter((l) => l.campaign_id === camp.id),
      currentToday,
      timezone
    )
  );

  return {
    ...raw,
    today: currentToday,
    campaigns,
    todayLogs,
    recentLogs: mergedLogs,
    monuments,
    castleLevel: computeCastleLevel(campaigns, monuments),
  };
}

export default function KingdomApp({
  mode,
  initialState,
  userEmail,
}: KingdomAppProps) {
  const router = useRouter();
  const [state, setState] = useState<KingdomStateResponse>(
    () => initialState ?? createDemoState('Asia/Jakarta')
  );
  const [activeTab, setActiveTab] = useState<'campaigns' | 'chronicle'>(
    'campaigns'
  );
  const [phaseMode, setPhaseMode] = useState<DayPhaseMode>('auto');
  const [selectedAdvisor, setSelectedAdvisor] = useState<AdvisorId>('vizier');
  const [activeEvent, setActiveEvent] = useState<VisualFeedbackEvent | null>(
    null
  );
  const [muted, setMuted] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [busyCampaignId, setBusyCampaignId] = useState<string | null>(null);
  const [busyMonumentId, setBusyMonumentId] = useState<string | null>(null);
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
              setState(normalizeDemoState(parsed));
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

  const timezone = state.kingdom.timezone || 'Asia/Jakarta';
  const today = state.today || getLocalDateString(timezone);
  const isTruceActive = state.kingdom.active_truce_date === today;

  const activeCampaigns = useMemo(
    () => state.campaigns.filter((c) => c.status === 'active'),
    [state.campaigns]
  );

  const kingdomDayNumber = useMemo(() => {
    if (activeCampaigns.length === 0) return 1;
    const earliest = activeCampaigns.reduce((min, c) => {
      const start = getCampaignStartDate(c, timezone);
      return start < min ? start : min;
    }, today);
    return getRunningDayNumber(earliest, today);
  }, [activeCampaigns, today, timezone]);

  const todayLogMap = useMemo(() => {
    const map = new Map<string, DailyLog>();
    for (const l of state.todayLogs) {
      if (l.log_date.slice(0, 10) === today) {
        map.set(l.campaign_id, l);
      }
    }
    return map;
  }, [state.todayLogs, today]);

  const completedTodayCount = useMemo(
    () =>
      activeCampaigns.filter(
        (c) => (c.today_status ?? todayLogMap.get(c.id)?.status) === 'done'
      ).length,
    [activeCampaigns, todayLogMap]
  );

  const visibleMonumentsCount = useMemo(
    () => state.monuments.filter((m) => m.is_visible_on_map && m.slot_id).length,
    [state.monuments]
  );

  const handleCheckIn = async (campaign: Campaign, status: 'done' | 'miss') => {
    // Layer 3 UI guard: reject duplicate check-in immediately
    if (
      campaign.today_status != null ||
      campaign.cycle_completed ||
      todayLogMap.has(campaign.id)
    ) {
      return;
    }

    setBannerError(null);
    setBusyCampaignId(campaign.id);

    try {
      if (mode === 'demo') {
        const cycleWindow = getCampaignCycleWindow(campaign, today, timezone);
        const existingCycleLogs = state.recentLogs.filter((l) => {
          if (l.campaign_id !== campaign.id) return false;
          const d = l.log_date.slice(0, 10);
          return d >= cycleWindow.cycleStart && d <= cycleWindow.cycleEnd;
        });
        const doneInCycle = existingCycleLogs.filter(
          (l) => l.status === 'done'
        ).length;

        if (campaign.frequency_type === 'every_n_days' && doneInCycle >= 1) {
          return;
        }
        if (
          campaign.frequency_type === 'weekly' &&
          status === 'done' &&
          doneInCycle >= Math.max(1, campaign.weekly_target || 1)
        ) {
          return;
        }

        const finalStatus: DailyLog['status'] =
          status === 'miss' && isTruceActive ? 'truce' : status;
        const newDelta: -1 | 0 | 1 =
          finalStatus === 'done' ? 1 : finalStatus === 'miss' ? -1 : 0;

        const prevStage = computeVisualStage(
          campaign.progress_days,
          campaign.target_days
        );
        const nextProgress = Math.max(
          0,
          Math.min(campaign.target_days, campaign.progress_days + newDelta)
        );
        const newStage = computeVisualStage(nextProgress, campaign.target_days);
        const completedNow = nextProgress >= campaign.target_days;
        const stageUp = newStage > prevStage && !completedNow;

        const savedLog: DailyLog = {
          id: `demo-log-${campaign.id}-${today}`,
          user_id: state.kingdom.user_id,
          campaign_id: campaign.id,
          log_date: today,
          status: finalStatus,
          delta_days: newDelta,
        };

        const nextRecentLogs = [
          ...state.recentLogs.filter(
            (l) =>
              !(
                l.campaign_id === campaign.id &&
                l.log_date.slice(0, 10) === today
              )
          ),
          savedLog,
        ];
        const nextTodayLogs = [
          ...state.todayLogs.filter((l) => l.campaign_id !== campaign.id),
          savedLog,
        ];

        const baseUpdatedCamp: Campaign = {
          ...campaign,
          progress_days: nextProgress,
          status: completedNow ? 'completed' : 'active',
          completed_at: completedNow ? new Date().toISOString() : null,
        };
        const updatedCamp = hydrateCampaignState(
          baseUpdatedCamp,
          nextRecentLogs.filter((l) => l.campaign_id === campaign.id),
          today,
          timezone
        );

        let nextMonuments: Monument[] = state.monuments;
        if (completedNow) {
          const freeSlot = allocateMonumentSlot(state.monuments);
          nextMonuments = [
            {
              id: `demo-mon-${campaign.id}`,
              user_id: state.kingdom.user_id,
              kingdom_id: state.kingdom.id,
              campaign_id: campaign.id,
              lore_name: campaign.lore_name,
              habit_text: campaign.habit_text,
              target_days: campaign.target_days,
              started_date: getCampaignStartDate(campaign, timezone),
              completed_date: today,
              slot_id: freeSlot,
              is_visible_on_map: Boolean(freeSlot),
            },
            ...state.monuments.filter((m) => m.campaign_id !== campaign.id),
          ];
        }

        const nextCampaigns = state.campaigns.map((c) =>
          c.id === campaign.id ? updatedCamp : c
        );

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
        else if (stageUp) playStageUpSfx();
        else if (kind === 'done') playDoneSfx();
        else if (kind === 'truce') playTruceSfx();
        else playMissSfx();

        const stageDesc =
          campaign.evolution_stages?.[newStage - 1] ??
          campaign.visual_change_done;

        setSelectedAdvisor(campaign.lead_advisor);
        setActiveEvent({
          id: `${Date.now()}-${campaign.id}`,
          kind,
          archetype: completedNow ? 'castle' : campaign.archetype,
          leadAdvisor: campaign.lead_advisor,
          campaignTitle: campaign.habit_text,
          calloutText: completedNow
            ? 'MONUMEN ABADI!'
            : stageUp
              ? `STAGE ${newStage}/10!`
              : kind === 'done'
                ? '+1 POIN!'
                : kind === 'truce'
                  ? 'TERLINDUNGI'
                  : '-1 POIN',
          statusLine: completedNow
            ? `Stage 10 tuntas! Monumen "${campaign.lore_name}" berdiri abadi di pelataran.`
            : stageUp
              ? `Evolusi Stage ${newStage}/10 tercapai untuk ${campaign.lore_name}!`
              : kind === 'done'
                ? `${campaign.habit_text} selesai (+1 poin)`
                : kind === 'truce'
                  ? `Perisai Gencatan melindungi ${campaign.habit_text} (0 penalti)`
                  : `${campaign.habit_text} terlewat (-1 poin, tidak reset ke 0)`,
          visualLine:
            kind === 'miss'
              ? campaign.visual_change_miss
              : stageUp
                ? stageDesc
                : campaign.visual_change_done,
          variantIndex,
          dialoguePool: campaign.dialogue_pool,
          stageUp: stageUp ? { fromStage: prevStage, toStage: newStage, stageDesc } : null,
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

      if (res.status === 409 && data?.alreadyLogged) {
        // Hydrate lock cleanly without throwing a scary error
        const lockedLog = data.todayLog as DailyLog | undefined;
        setState((prev) => ({
          ...prev,
          todayLogs: lockedLog
            ? [
                ...prev.todayLogs.filter((l) => l.campaign_id !== campaign.id),
                lockedLog,
              ]
            : prev.todayLogs,
          campaigns: prev.campaigns.map((c) =>
            c.id === campaign.id
              ? {
                  ...c,
                  today_status: data.todayStatus ?? c.today_status ?? 'done',
                  cycle_completed: true,
                }
              : c
          ),
        }));
        return;
      }

      if (!res.ok) {
        setBannerError(data?.error || 'Gagal mencatat progres.');
        return;
      }

      const updatedCamp = data.campaign as Campaign;
      const savedLog = data.todayLog as DailyLog;
      const nextMonuments = data.monuments as Monument[];
      const completedNow = Boolean(data.completedNow);
      const stageUp = Boolean(data.stageUp);
      const prevStage = Number(data.prevStage || 1);
      const newStage = Number(
        data.newStage ||
          computeVisualStage(updatedCamp.progress_days, updatedCamp.target_days)
      );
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
            (l) =>
              !(
                l.campaign_id === updatedCamp.id &&
                l.log_date.slice(0, 10) === today
              )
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
      else if (stageUp) playStageUpSfx();
      else if (kind === 'done') playDoneSfx();
      else if (kind === 'truce') playTruceSfx();
      else playMissSfx();

      const stageDesc =
        updatedCamp.evolution_stages?.[newStage - 1] ??
        updatedCamp.visual_change_done;

      setSelectedAdvisor(updatedCamp.lead_advisor);
      setActiveEvent({
        id: `${Date.now()}-${updatedCamp.id}`,
        kind,
        archetype: completedNow ? 'castle' : updatedCamp.archetype,
        leadAdvisor: updatedCamp.lead_advisor,
        campaignTitle: updatedCamp.habit_text,
        calloutText: completedNow
          ? 'MONUMEN ABADI!'
          : stageUp
            ? `STAGE ${newStage}/10!`
            : kind === 'done'
              ? '+1 POIN!'
              : kind === 'truce'
                ? 'TERLINDUNGI'
                : '-1 POIN',
        statusLine: completedNow
          ? `Stage 10 tuntas! Monumen "${updatedCamp.lore_name}" berdiri abadi di pelataran.`
          : stageUp
            ? `Evolusi Stage ${newStage}/10 tercapai untuk ${updatedCamp.lore_name}!`
            : kind === 'done'
              ? `${updatedCamp.habit_text} selesai (+1 poin)`
              : kind === 'truce'
                ? `Perisai Gencatan melindungi ${updatedCamp.habit_text} (0 penalti)`
                : `${updatedCamp.habit_text} terlewat (-1 poin, tidak reset ke 0)`,
        visualLine:
          kind === 'miss'
            ? updatedCamp.visual_change_miss
            : stageUp
              ? stageDesc
              : updatedCamp.visual_change_done,
        variantIndex,
        dialoguePool: updatedCamp.dialogue_pool,
        stageUp: stageUp ? { fromStage: prevStage, toStage: newStage, stageDesc } : null,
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
        const nextTodayLogs = [...state.todayLogs];
        const nextRecentLogs = [...state.recentLogs];

        const updatedCamps = state.campaigns.map((camp) => {
          if (camp.status !== 'active') return camp;
          const existing = todayLogMap.get(camp.id);
          if (existing?.status === 'done') return camp;
          const nextProg =
            existing?.status === 'miss' && existing.delta_days === -1
              ? Math.min(camp.target_days, camp.progress_days + 1)
              : camp.progress_days;
          const truceLog: DailyLog = {
            id: `demo-truce-${camp.id}-${today}`,
            user_id: state.kingdom.user_id,
            campaign_id: camp.id,
            log_date: today,
            status: 'truce',
            delta_days: 0,
          };
          const tIdx = nextTodayLogs.findIndex((l) => l.campaign_id === camp.id);
          if (tIdx >= 0) nextTodayLogs[tIdx] = truceLog;
          else nextTodayLogs.push(truceLog);

          const rIdx = nextRecentLogs.findIndex(
            (l) =>
              l.campaign_id === camp.id && l.log_date.slice(0, 10) === today
          );
          if (rIdx >= 0) nextRecentLogs[rIdx] = truceLog;
          else nextRecentLogs.push(truceLog);

          return hydrateCampaignState(
            { ...camp, progress_days: nextProg },
            nextRecentLogs.filter((l) => l.campaign_id === camp.id),
            today,
            timezone
          );
        });

        const nextState: KingdomStateResponse = {
          ...state,
          kingdom: nextKingdom,
          campaigns: updatedCamps,
          todayLogs: nextTodayLogs,
          recentLogs: nextRecentLogs,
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
          dialoguePool:
            state.campaigns[0]?.dialogue_pool ?? ({} as Campaign['dialogue_pool']),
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
        dialoguePool:
          state.campaigns[0]?.dialogue_pool ?? ({} as Campaign['dialogue_pool']),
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
    frequencyType,
    intervalDays,
    weeklyTarget,
    interpretation,
  }: CreateHabitConfirmPayload) => {
    if (mode === 'demo') {
      const baseCreated: Campaign = {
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
        started_at: today,
        frequency_type: frequencyType,
        interval_days: intervalDays,
        weekly_target: weeklyTarget,
        evolution_stages: interpretation.evolution_stages,
        dialogue_pool: interpretation.dialogue_pool,
        completed_at: null,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      const created = hydrateCampaignState(baseCreated, [], today, timezone);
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
        targetPoints: targetDays,
        frequencyType,
        intervalDays,
        weeklyTarget,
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

  const handleToggleMonumentVisibility = async (monument: Monument) => {
    setBannerError(null);
    setBusyMonumentId(monument.id);
    const nextVisible = !monument.is_visible_on_map;

    try {
      if (mode === 'demo') {
        let nextSlot: string | null = null;
        if (nextVisible) {
          nextSlot = allocateMonumentSlot(
            state.monuments,
            monument.slot_id,
            monument.id
          );
          if (!nextSlot) {
            setBannerError(
              'Semua 3 slot Monumen di Distrik 1 sedang terisi. Sembunyikan salah satu monumen dulu agar tidak tumpang tindih.'
            );
            return;
          }
        }

        const nextMonuments = state.monuments.map((m) =>
          m.id === monument.id
            ? { ...m, is_visible_on_map: nextVisible, slot_id: nextSlot }
            : m
        );
        const nextState: KingdomStateResponse = {
          ...state,
          monuments: nextMonuments,
        };
        setState(nextState);
        persistDemo(nextState);
        playTapSfx();
        return;
      }

      const res = await fetch(`/api/monuments/${monument.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ is_visible_on_map: nextVisible }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBannerError(data?.error || 'Gagal mengatur tampilan monumen.');
        return;
      }
      setState((prev) => ({
        ...prev,
        monuments: data.monuments as Monument[],
      }));
      playTapSfx();
    } catch {
      setBannerError('Gagal memperbarui slot monumen.');
    } finally {
      setBusyMonumentId(null);
    }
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
        const truce = state.recentLogs.filter(
          (l) => l.status === 'truce'
        ).length;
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
      {/* Compact Header with Local Date (Asia/Jakarta) */}
      <header className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl border-2 border-[#231b2e] bg-[#6e473b] text-[#fff1b8] shadow-sm">
            <Crown className="h-5 w-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-base font-extrabold leading-tight text-[#231b2e] sm:text-lg">
                Kerajaan Habit
              </h1>
              <span className="rounded-full border border-[#cfb695] bg-[#f7efe0] px-1.5 py-0.5 text-[9px] font-bold text-[#6e473b]">
                v1.1
              </span>
              {mode === 'demo' && (
                <span className="rounded-full border border-amber-400 bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-900">
                  Mode Demo
                </span>
              )}
            </div>
            <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[11px] font-semibold text-[#6e473b]">
              <span className="inline-flex items-center gap-1 text-[#231b2e]">
                <Calendar className="h-3 w-3 text-[#c96a4b]" />
                {formatIndonesianHeaderDate(today)} · Hari ke-{kingdomDayNumber}
              </span>
              <span className="opacity-50">|</span>
              <span>
                {state.kingdom.kingdom_name} · {completedTodayCount}/
                {activeCampaigns.length} selesai
              </span>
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
          penalti maksimal <strong>-3 poin per kampanye</strong> (total -
          {state.rolloverSummary.appliedPenaltyDays} poin) agar progres kerajaan
          tetap terjaga.
          {state.rolloverSummary.truceProtectedDays > 0 && (
            <>
              {' '}
              Perisai Gencatan melindungi{' '}
              {state.rolloverSummary.truceProtectedDays} catatan.
            </>
          )}
        </div>
      )}

      {bannerError && (
        <div className="mb-3 flex items-center justify-between gap-2 rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-800">
          <span>{bannerError}</span>
          <button
            type="button"
            onClick={() => setBannerError(null)}
            className="text-[11px] underline"
          >
            Tutup
          </button>
        </div>
      )}

      {/* CRITICAL STICKY TWO-COLUMN LAYOUT */}
      <main className="grid grid-cols-1 gap-3.5 lg:grid-cols-12 lg:items-start">
        <div className="contents lg:sticky lg:top-3 lg:col-span-7 lg:flex lg:flex-col lg:gap-3.5">
          <div className="sticky top-0 z-30 -mx-3 bg-[#f6efe2]/95 px-3 pt-2 pb-1 backdrop-blur-sm sm:-mx-4 sm:px-4 lg:static lg:mx-0 lg:bg-transparent lg:p-0 lg:backdrop-blur-none">
            <KingdomCanvas
              campaigns={state.campaigns}
              todayLogs={state.todayLogs}
              monuments={state.monuments}
              castleLevel={state.castleLevel}
              isTruceActive={isTruceActive}
              timezone={timezone}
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
              disabled={
                busyTruce || isTruceActive || state.kingdom.truce_tokens <= 0
              }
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
                    today={today}
                    timezone={timezone}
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
                    {visibleMonumentsCount}/{state.monuments.length} Monumen
                    tampil di peta Distrik 1
                  </span>
                  <span className="text-[11px] underline">Atur Kronik</span>
                </button>
              )}
            </div>
          ) : (
            <ChronicleTab
              monuments={state.monuments}
              latestCouncilSummary={state.latestCouncilSummary}
              loadingCouncil={loadingCouncil}
              busyMonumentId={busyMonumentId}
              onGenerateCouncil={handleGenerateCouncil}
              onToggleMonumentVisibility={handleToggleMonumentVisibility}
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
