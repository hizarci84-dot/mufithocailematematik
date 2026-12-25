import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  FlaskConical,
  ListChecks,
  Maximize2,
  MessageCircle,
  Minimize2,
  Play,
  Trophy,
  X,
} from 'lucide-react';
import type { TopicModule } from '../types/studio';
import { activateAnimationAutoPlay, fitModalIframeOnMobile } from '../utils/iframePreview';

export interface AssignmentStep {
  key: string;
  topic: TopicModule;
  mode: 'animation' | 'lab';
  url: string;
  label: string;
}

export interface AssignmentPlaylist {
  rawParam: string;
  title: string;
  note: string;
  steps: AssignmentStep[];
}

interface AssignmentPlaylistModalProps {
  playlist: AssignmentPlaylist | null;
  onClose: () => void;
}

const PROGRESS_KEY_PREFIX = 'mh_playlist_done_';

export function parseAssignmentFromUrl(
  topics: TopicModule[],
  search: string = window.location.search
): AssignmentPlaylist | null {
  try {
    const params = new URLSearchParams(search);
    const raw = (params.get('liste') || '').trim();
    if (!raw) return null;

    const topicMap = new Map(topics.map((t) => [t.id, t]));
    const tokens = raw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 12);

    const steps: AssignmentStep[] = [];
    tokens.forEach((tok, idx) => {
      const [idPart, modePart] = tok.split(':');
      const topic = topicMap.get(idPart);
      if (!topic) return;

      const wantLab = modePart === 'l' || modePart === 'e' || modePart === 'lab';
      const readyAnims = topic.animations.filter((a) => !a.isDraft);
      const readyLabs = topic.labs.filter((l) => !l.isDraft);

      let mode: 'animation' | 'lab' = wantLab ? 'lab' : 'animation';
      let variant = wantLab ? readyLabs[0] || readyAnims[0] : readyAnims[0] || readyLabs[0];
      if (!variant) return;
      if (wantLab && !readyLabs[0] && readyAnims[0]) mode = 'animation';
      if (!wantLab && !readyAnims[0] && readyLabs[0]) mode = 'lab';

      steps.push({
        key: `${idx}-${topic.id}-${mode}`,
        topic,
        mode,
        url: variant.url,
        label: mode === 'animation' ? 'Animasyon' : 'Etkinlik / Lab',
      });
    });

    if (steps.length === 0) return null;

    return {
      rawParam: raw,
      title: (params.get('baslik') || '').trim() || 'Haftalık Matematik Ders Akışı',
      note: (params.get('not') || '').trim(),
      steps,
    };
  } catch {
    return null;
  }
}

export function AssignmentPlaylistModal({ playlist, onClose }: AssignmentPlaylistModalProps) {
  const modalRef = useRef<HTMLDivElement>(null);
  const [activeIdx, setActiveIdx] = useState(0);
  const [completedKeys, setCompletedKeys] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const storageKey = useMemo(
    () => (playlist ? `${PROGRESS_KEY_PREFIX}${playlist.rawParam}` : ''),
    [playlist]
  );

  useEffect(() => {
    if (!playlist) return;
    setActiveIdx(0);
    setIsLoading(true);
    try {
      const saved = localStorage.getItem(storageKey);
      setCompletedKeys(saved ? JSON.parse(saved) : []);
    } catch {
      setCompletedKeys([]);
    }
  }, [playlist, storageKey]);

  useEffect(() => {
    if (!playlist) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !document.fullscreenElement) onClose();
    };
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('fullscreenchange', onFs);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('fullscreenchange', onFs);
    };
  }, [playlist, onClose]);

  if (!playlist) return null;

  const activeStep = playlist.steps[activeIdx] || playlist.steps[0];
  const rawUrl = `${import.meta.env.BASE_URL}${activeStep.url}`;
  const doneCount = playlist.steps.filter((s) => completedKeys.includes(s.key)).length;
  const allDone = doneCount === playlist.steps.length;
  const pct = Math.round((doneCount / playlist.steps.length) * 100);
  const isCurrentDone = completedKeys.includes(activeStep.key);

  const saveCompleted = (next: string[]) => {
    setCompletedKeys(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      // Ignore storage failures
    }
  };

  const toggleCurrentAndNext = () => {
    const nextDone = isCurrentDone
      ? completedKeys
      : [...completedKeys, activeStep.key];
    saveCompleted(nextDone);
    if (activeIdx < playlist.steps.length - 1) {
      setActiveIdx(activeIdx + 1);
      setIsLoading(true);
    }
  };

  const toggleFullscreen = async () => {
    if (!modalRef.current) return;
    try {
      if (!document.fullscreenElement) await modalRef.current.requestFullscreen();
      else await document.exitFullscreen();
    } catch {
      // Ignore fullscreen restrictions
    }
  };

  const waCompleteUrl = `https://wa.me/?text=${encodeURIComponent(
    `✅ "${playlist.title}" ders akışındaki tüm ${playlist.steps.length} adımı tamamladım! (${playlist.steps
      .map((s) => s.topic.code)
      .join(', ')})`
  )}`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#191a1e]/75 p-2 backdrop-blur-sm sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={playlist.title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={modalRef}
        className={`flex h-full max-h-[95vh] w-full max-w-7xl flex-col overflow-hidden border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-2xl ${
          isFullscreen ? 'max-h-screen rounded-none' : 'rounded-3xl'
        }`}
      >
        {/* Header & Progress */}
        <div className="border-b border-[var(--border-warm)] bg-[var(--bg-canvas)] px-4 py-3 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-md bg-[var(--accent-cobalt)] px-2 py-0.5 text-[11px] font-extrabold text-white">
                  <ListChecks className="h-3.5 w-3.5" />
                  DERS AKIŞI • {doneCount}/{playlist.steps.length}
                </span>
                <h2 className="truncate text-base font-extrabold text-[var(--text-primary)] sm:text-lg">
                  {playlist.title}
                </h2>
              </div>
              {playlist.note && (
                <p className="mt-0.5 truncate text-xs font-medium text-[var(--text-secondary)]">
                  Öğretmen Notu: {playlist.note}
                </p>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              <a
                href={rawUrl}
                target="_blank"
                rel="noreferrer"
                title="Bu adımı yeni sekmede aç"
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border-warm)] bg-[var(--bg-surface)] text-[var(--text-secondary)] transition hover:border-[var(--text-primary)] hover:text-[var(--text-primary)]"
              >
                <ExternalLink className="h-4 w-4" />
              </a>
              <button
                type="button"
                onClick={toggleFullscreen}
                title={isFullscreen ? 'Tam ekrandan çık' : 'Tam ekran'}
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border-warm)] bg-[var(--bg-surface)] text-[var(--text-secondary)] transition hover:border-[var(--text-primary)] hover:text-[var(--text-primary)]"
              >
                {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
              </button>
              <button
                type="button"
                onClick={onClose}
                title="Kapat"
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--accent-terracotta)] text-white transition hover:opacity-90"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Step Strip & Progress Bar */}
          <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-linen)]">
            <div
              className="h-full rounded-full bg-emerald-600 transition-all duration-300"
              style={{ width: `${pct}%` }}
            />
          </div>

          <div className="mt-2.5 flex items-center gap-1.5 overflow-x-auto pb-1">
            {playlist.steps.map((step, idx) => {
              const isAct = idx === activeIdx;
              const isDone = completedKeys.includes(step.key);
              return (
                <button
                  key={step.key}
                  type="button"
                  onClick={() => {
                    setActiveIdx(idx);
                    setIsLoading(true);
                  }}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                    isAct
                      ? 'border-[var(--bg-ink)] bg-[var(--bg-ink)] text-[#FFFDF8]'
                      : isDone
                        ? 'border-emerald-600/35 bg-emerald-600/10 text-emerald-800'
                        : 'border-[var(--border-warm)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]'
                  }`}
                >
                  {isDone ? (
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                  ) : step.mode === 'animation' ? (
                    <Play className="h-3 w-3 fill-current" />
                  ) : (
                    <FlaskConical className="h-3 w-3" />
                  )}
                  <span>
                    {idx + 1}. {step.topic.title}
                  </span>
                  <span className="opacity-70">({step.mode === 'animation' ? 'Anim' : 'Lab'})</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* All-Completed Celebration Banner */}
        {allDone && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-300 bg-emerald-50 px-4 py-2.5 text-xs font-bold text-emerald-900 sm:px-6">
            <div className="flex items-center gap-2">
              <Trophy className="h-4 w-4 text-emerald-700" />
              <span>Tebrikler! Bu ders akışındaki tüm {playlist.steps.length} adımı tamamladın.</span>
            </div>
            <a
              href={waCompleteUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-extrabold text-white transition hover:bg-emerald-800"
            >
              <MessageCircle className="h-3.5 w-3.5" />
              <span>Öğretmene WhatsApp’tan Bildir</span>
            </a>
          </div>
        )}

        {/* Active Step Iframe */}
        <div className="relative flex-1 bg-[#14171d]">
          {isLoading && (
            <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-[var(--bg-canvas)]/90">
              <div className="flex items-center gap-2 rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface)] px-4 py-2.5 text-xs font-extrabold shadow-sm">
                <span>
                  Adım {activeIdx + 1}: {activeStep.topic.title} yükleniyor...
                </span>
              </div>
            </div>
          )}

          <iframe
            key={activeStep.key}
            src={rawUrl}
            title={`${activeStep.topic.title} — ${activeStep.label}`}
            className="h-full w-full border-0 bg-white"
            allow="fullscreen"
            allowFullScreen
            onLoad={(e) => {
              setIsLoading(false);
              const frame = e.currentTarget;
              fitModalIframeOnMobile(frame);
              if (activeStep.mode === 'animation') {
                activateAnimationAutoPlay(frame);
              }
            }}
          />
        </div>

        {/* Bottom Step Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-warm)] bg-[var(--bg-canvas)] px-4 py-2.5 sm:px-6">
          <div className="text-xs font-bold text-[var(--text-secondary)]">
            <span className="font-mono-code text-[var(--text-primary)]">{activeStep.topic.code}</span>
            {' • '}
            Adım {activeIdx + 1} / {playlist.steps.length} ({activeStep.label})
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={activeIdx === 0}
              onClick={() => {
                setActiveIdx((i) => Math.max(0, i - 1));
                setIsLoading(true);
              }}
              className="inline-flex h-9 items-center gap-1 rounded-xl border border-[var(--border-warm)] bg-[var(--bg-surface)] px-3 text-xs font-bold text-[var(--text-primary)] transition hover:border-[var(--text-primary)] disabled:opacity-40"
            >
              <ChevronLeft className="h-4 w-4" />
              <span>Önceki</span>
            </button>

            <button
              type="button"
              onClick={toggleCurrentAndNext}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-emerald-700 px-4 text-xs font-extrabold text-white transition hover:bg-emerald-800"
            >
              <Check className="h-4 w-4" />
              <span>
                {activeIdx < playlist.steps.length - 1
                  ? 'Tamamladım & Sonrakine Geç'
                  : isCurrentDone
                    ? 'Tamamlandı ✓'
                    : 'Akışı Tamamla'}
              </span>
              {activeIdx < playlist.steps.length - 1 && <ChevronRight className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
