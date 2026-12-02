import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Image as ImageIcon,
  Layers,
  Maximize2,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  PROJECT_ANIMATED_FLOOR_PLANS,
  PROJECT_VISUAL_PLANS,
  type AnimatedFloorPlanStage,
  type ProjectVisualPlan,
} from '../../config/projectVisualPlans';
import { trackClarityEvent } from '../../utils/clarityAnalytics';
import { getOptimizedWebpUrl } from '../../lib/imageOptimization';

interface ProjectVisualFloorPlansProps {
  projectId: string;
  projectName: string;
  levels?: { id: string; name: string }[];
  accentColor?: string;
}

interface FloorPlanModalItem {
  id: string;
  title: string;
  shortTitle?: string;
}

interface FullscreenFloorPlanModalProps {
  isOpen: boolean;
  onClose: () => void;
  ariaLabel: string;
  projectName: string;
  subtitleLabel: string;
  activeTitle: string;
  accentColor: string;
  items: FloorPlanModalItem[];
  activeId: string;
  onSelectItem: (id: string) => void;
  imageUrl: string;
  fallbackImageUrl?: string;
  imageAlt: string;
  zoom: number;
  onChangeZoom: (nextZoom: number) => void;
  lightBackdrop?: boolean;
  activeBubbleClass?: string;
  isAnimatedMode?: boolean;
}

function FullscreenFloorPlanModal({
  isOpen,
  onClose,
  ariaLabel,
  projectName,
  subtitleLabel,
  activeTitle,
  accentColor,
  items,
  activeId,
  onSelectItem,
  imageUrl,
  fallbackImageUrl,
  imageAlt,
  zoom,
  onChangeZoom,
  lightBackdrop = false,
  activeBubbleClass = '',
  isAnimatedMode = false,
}: FullscreenFloorPlanModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen || typeof document === 'undefined') return null;

  const gridColsClass = isAnimatedMode
    ? 'grid-cols-2 sm:flex sm:flex-wrap'
    : items.length === 2
    ? 'grid-cols-2 sm:flex sm:flex-wrap'
    : items.length === 1
    ? 'grid-cols-1 sm:flex sm:flex-wrap'
    : 'grid-cols-3 sm:flex sm:flex-wrap';

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={ariaLabel}
      className="fixed inset-0 z-[130] flex h-[100dvh] w-screen flex-col overflow-hidden bg-[#060709] text-white"
    >
      {/* Barra superior con safe-area y controles de zoom */}
      <div
        className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#0B0B0E] px-3 py-2.5 sm:px-5 sm:py-3.5 shrink-0"
        style={{
          paddingTop: 'max(0.625rem, env(safe-area-inset-top, 0px))',
          paddingLeft: 'max(0.75rem, env(safe-area-inset-left, 0px))',
          paddingRight: 'max(0.75rem, env(safe-area-inset-right, 0px))',
        }}
      >
        <div className="min-w-0 flex-1">
          <span className="block text-[10px] sm:text-xs font-mono uppercase tracking-wider text-white/60 truncate">
            {projectName} · {subtitleLabel}
          </span>
          <span className="block text-xs sm:text-sm font-bold truncate" style={{ color: accentColor }}>
            {activeTitle}
          </span>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onChangeZoom(Math.max(1, Number((zoom - 0.75).toFixed(2))))}
            disabled={zoom <= 1}
            aria-label="Alejar plano"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-white/5 hover:bg-white/15 disabled:opacity-35 text-white cursor-pointer touch-manipulation"
          >
            <ZoomOut aria-hidden="true" className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => onChangeZoom(zoom >= 2.5 ? 1 : Number((zoom + 0.75).toFixed(2)))}
            aria-label="Acercar plano"
            className="flex h-10 px-3 items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/5 hover:bg-white/15 text-xs font-mono font-bold text-white cursor-pointer touch-manipulation"
          >
            <ZoomIn aria-hidden="true" className="h-3.5 w-3.5" style={{ color: accentColor }} />
            <span>{Math.round(zoom * 100)}%</span>
          </button>
          {zoom > 1 && (
            <button
              type="button"
              onClick={() => onChangeZoom(1)}
              aria-label="Restablecer zoom"
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-white/5 hover:bg-white/15 text-white cursor-pointer touch-manipulation"
            >
              <RotateCcw aria-hidden="true" className="h-4 w-4" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar plano ampliado"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/10 hover:bg-white/20 text-white cursor-pointer touch-manipulation"
          >
            <X aria-hidden="true" className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Selector rápido de pisos */}
      <div
        className={`grid ${gridColsClass} gap-1.5 border-b border-white/10 bg-[#08080B] px-3 py-2 sm:px-5 shrink-0`}
        style={{
          paddingLeft: 'max(0.75rem, env(safe-area-inset-left, 0px))',
          paddingRight: 'max(0.75rem, env(safe-area-inset-right, 0px))',
        }}
      >
        {items.map((item, index) => {
          const isActive = activeId === item.id;
          return (
            <button
              key={`modal-${item.id}`}
              type="button"
              onClick={() => onSelectItem(item.id)}
              className={`flex min-h-10 sm:min-h-9 items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap sm:px-3.5 touch-manipulation ${
                isAnimatedMode
                  ? isActive
                    ? activeBubbleClass
                    : 'apple-aqua-bubble text-white/85 hover:text-white'
                  : ''
              }`}
              style={
                !isAnimatedMode
                  ? isActive
                    ? { backgroundColor: accentColor, color: '#060608' }
                    : { backgroundColor: '#FFFFFF08', color: '#FFFFFFA6' }
                  : undefined
              }
            >
              <span className="font-mono text-[10px] opacity-65">
                {String(index + 1).padStart(2, '0')}
              </span>
              <span className="sm:hidden truncate">{item.shortTitle || item.title}</span>
              <span className="hidden sm:inline truncate">{item.title}</span>
            </button>
          );
        })}
      </div>

      {/* Viewport con scroll y zoom táctil sin recortes en bordes */}
      <div
        className={`flex-1 min-h-0 overflow-auto overscroll-contain ${
          lightBackdrop ? 'bg-white' : 'bg-[#060709]'
        }`}
        style={{ touchAction: 'pan-x pan-y pinch-zoom' }}
      >
        {zoom === 1 ? (
          <div className="flex h-full w-full items-center justify-center p-2 sm:p-5">
            <img
              key={imageUrl}
              src={encodeURI(imageUrl)}
              alt={imageAlt}
              onClick={() => onChangeZoom(1.75)}
              onError={(e) => {
                if (!fallbackImageUrl) return;
                const fallback = encodeURI(fallbackImageUrl);
                if (e.currentTarget.src !== new URL(fallback, window.location.origin).href) {
                  e.currentTarget.src = fallback;
                }
              }}
              className="max-h-full max-w-full w-auto h-auto object-contain rounded-xl select-none cursor-zoom-in"
            />
          </div>
        ) : (
          <div className="p-2 sm:p-5">
            <div style={{ width: `${zoom * 100}%` }} className="mx-auto">
              <img
                key={imageUrl}
                src={encodeURI(imageUrl)}
                alt={imageAlt}
                onClick={() => onChangeZoom(1)}
                onError={(e) => {
                  if (!fallbackImageUrl) return;
                  const fallback = encodeURI(fallbackImageUrl);
                  if (e.currentTarget.src !== new URL(fallback, window.location.origin).href) {
                    e.currentTarget.src = fallback;
                  }
                }}
                className="block w-full h-auto rounded-xl select-none cursor-zoom-out"
              />
            </div>
          </div>
        )}
      </div>

      {/* Pie informativo compacto en móvil con safe-area */}
      <div
        className="flex items-center justify-between gap-2 border-t border-white/10 bg-[#0B0B0E] px-3 py-2 text-[10px] font-mono text-white/60 shrink-0 sm:px-5"
        style={{
          paddingBottom: 'max(0.5rem, env(safe-area-inset-bottom, 0px))',
          paddingLeft: 'max(0.75rem, env(safe-area-inset-left, 0px))',
          paddingRight: 'max(0.75rem, env(safe-area-inset-right, 0px))',
        }}
      >
        <span className="truncate">Toca la imagen o usa + / - para hacer zoom · Pellizca para ampliar</span>
        <span className="shrink-0 font-bold" style={{ color: accentColor }}>
          {Math.round(zoom * 100)}%
        </span>
      </div>
    </div>,
    document.body
  );
}

export function ProjectVisualFloorPlans({
  projectId,
  projectName,
  levels = [],
  accentColor = '#9CD01A',
}: ProjectVisualFloorPlansProps) {
  const animatedConfig = PROJECT_ANIMATED_FLOOR_PLANS[projectId];

  const plans = useMemo<ProjectVisualPlan[]>(() => {
    const configured = PROJECT_VISUAL_PLANS[projectId];
    if (configured?.length) return configured;
    return levels.length
      ? levels.map((level) => ({ id: level.id, title: level.name, imageUrl: '' }))
      : [{ id: 'general', title: 'Distribución general', imageUrl: '' }];
  }, [projectId, levels]);

  const [selectedId, setSelectedId] = useState<string>(() =>
    animatedConfig ? 'nivel-1' : ''
  );
  const [settledStageId, setSettledStageId] = useState<string>(() =>
    animatedConfig ? 'nivel-1' : ''
  );
  const [failedImage, setFailedImage] = useState<string | null>(null);
  const [modalZoom, setModalZoom] = useState<number>(1);
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);

  // Estado para animación interactiva con doble video nativo (adelante + reversa para iOS/Android/PC)
  const sectionRef = useRef<HTMLElement | null>(null);
  const fwdVideoRef = useRef<HTMLVideoElement | null>(null);
  const revVideoRef = useRef<HTMLVideoElement | null>(null);
  const animRafRef = useRef<number | null>(null);
  const safetyTimerRef = useRef<number | null>(null);
  const transitionTokenRef = useRef<number>(0);
  const currentStageTimeRef = useRef<number>(
    animatedConfig
      ? (animatedConfig.stages.find((s) => s.id === 'nivel-1') || animatedConfig.stages[0]).timeSec
      : 0
  );
  const timeBadgeRef = useRef<HTMLSpanElement | null>(null);
  const [isTransitioning, setIsTransitioning] = useState<boolean>(false);
  const [isAutoTouring, setIsAutoTouring] = useState<boolean>(false);
  const [activeVideoSlot, setActiveVideoSlot] = useState<'fwd' | 'rev' | null>(null);
  const [isVideoVisible, setIsVideoVisible] = useState<boolean>(false);

  const syncTimeBadgeDom = useCallback(
    (timeSec: number) => {
      if (timeBadgeRef.current) {
        timeBadgeRef.current.textContent = `${projectName} · ${timeSec.toFixed(1)}s`;
      }
    },
    [projectName]
  );

  const isGold = accentColor.toUpperCase() === '#DFC47B';
  const activeBubbleClass = isGold
    ? 'apple-aqua-bubble-gold text-[#060608] font-black'
    : 'apple-aqua-bubble-lime text-[#060804] font-black';

  const activeStage: AnimatedFloorPlanStage | undefined = animatedConfig
    ? animatedConfig.stages.find((s) => s.id === selectedId) || animatedConfig.stages[1] || animatedConfig.stages[0]
    : undefined;

  const settledStage: AnimatedFloorPlanStage | undefined = animatedConfig
    ? animatedConfig.stages.find((s) => s.id === settledStageId) || activeStage
    : undefined;

  const activePlan = plans.find((plan) => plan.id === selectedId) || plans[0];
  const hasImage = Boolean(activePlan?.imageUrl.trim()) && failedImage !== activePlan?.imageUrl;

  const stopAnimationLoop = useCallback((hideVideo = true) => {
    transitionTokenRef.current += 1;
    if (animRafRef.current !== null) {
      cancelAnimationFrame(animRafRef.current);
      animRafRef.current = null;
    }
    if (safetyTimerRef.current !== null) {
      window.clearTimeout(safetyTimerRef.current);
      safetyTimerRef.current = null;
    }
    if (fwdVideoRef.current) {
      fwdVideoRef.current.loop = false;
      fwdVideoRef.current.pause();
    }
    if (revVideoRef.current) {
      revVideoRef.current.loop = false;
      revVideoRef.current.pause();
    }
    if (hideVideo) {
      setIsVideoVisible(false);
    }
    setIsTransitioning(false);
  }, []);

  // Inicializa la etapa base y pre-carga los videos al acercarse a la sección
  useEffect(() => {
    if (!animatedConfig) return;
    const initialStage =
      animatedConfig.stages.find((s) => s.id === 'nivel-1') || animatedConfig.stages[0];
    setSelectedId(initialStage.id);
    setSettledStageId(initialStage.id);
    currentStageTimeRef.current = initialStage.timeSec;
    syncTimeBadgeDom(initialStage.timeSec);
    setIsVideoVisible(false);

    const el = sectionRef.current;
    let observer: IntersectionObserver | null = null;
    if (el && typeof IntersectionObserver !== 'undefined') {
      observer = new IntersectionObserver(
        ([entry]) => {
          if (!entry?.isIntersecting) return;
          if (fwdVideoRef.current && fwdVideoRef.current.readyState === 0) {
            fwdVideoRef.current.load();
          }
          if (revVideoRef.current && revVideoRef.current.readyState === 0) {
            revVideoRef.current.load();
          }
          observer?.disconnect();
        },
        { rootMargin: '250px' }
      );
      observer.observe(el);
    }

    return () => {
      observer?.disconnect();
      stopAnimationLoop(true);
    };
  }, [animatedConfig, stopAnimationLoop, syncTimeBadgeDom]);

  // Ejecuta una transición nativa en video (adelante o reversa) sincronizada con el gesto táctil
  const animateVideoToStage = useCallback(
    (stage: AnimatedFloorPlanStage) => {
      setSelectedId(stage.id);
      setIsAutoTouring(false);
      trackClarityEvent(`animacion_planta_${projectId}_${stage.id}`);

      if (!animatedConfig) {
        syncTimeBadgeDom(stage.timeSec);
        return;
      }

      const fromTime = currentStageTimeRef.current;
      const targetTime = stage.timeSec;
      const delta = targetTime - fromTime;

      if (Math.abs(delta) < 0.08) {
        stopAnimationLoop(true);
        currentStageTimeRef.current = targetTime;
        setSettledStageId(stage.id);
        syncTimeBadgeDom(targetTime);
        return;
      }

      const isForward = delta > 0;
      const slot: 'fwd' | 'rev' = isForward ? 'fwd' : 'rev';
      const vid = isForward ? fwdVideoRef.current : revVideoRef.current;
      const otherVid = isForward ? revVideoRef.current : fwdVideoRef.current;

      if (!vid || (!isForward && !animatedConfig.reverseVideoUrl)) {
        stopAnimationLoop(true);
        currentStageTimeRef.current = targetTime;
        setSettledStageId(stage.id);
        syncTimeBadgeDom(targetTime);
        return;
      }

      stopAnimationLoop(false);
      const myToken = ++transitionTokenRef.current;

      if (otherVid) {
        otherVid.pause();
        if (otherVid.readyState === 0) {
          otherVid.load();
        }
      }

      setIsVideoVisible(false);
      setActiveVideoSlot(slot);
      setIsTransitioning(true);

      vid.muted = true;
      vid.defaultMuted = true;
      vid.playsInline = true;
      vid.loop = false;
      try {
        vid.playbackRate = 1.25;
      } catch {}

      const getBounds = () => {
        const actualDur =
          vid.duration && Number.isFinite(vid.duration) && vid.duration > 1
            ? vid.duration
            : animatedConfig.durationSec;
        if (isForward) {
          return { actualDur, start: fromTime, end: targetTime };
        }
        return {
          actualDur,
          start: Math.max(0, actualDur - fromTime),
          end: Math.min(actualDur, actualDur - targetTime),
        };
      };

      let hasSeeked = false;
      const applyStartSeek = () => {
        if (hasSeeked || vid.readyState < 1 || transitionTokenRef.current !== myToken) return;
        hasSeeked = true;
        const { start } = getBounds();
        try {
          vid.currentTime = start;
        } catch {}
      };

      if (vid.readyState >= 1) {
        applyStartSeek();
      } else {
        const onMeta = () => {
          if (transitionTokenRef.current === myToken) {
            applyStartSeek();
          }
        };
        vid.addEventListener('loadedmetadata', onMeta, { once: true });
      }

      // Salvaguarda por si la red o el decodificador del dispositivo demora demasiado
      const maxWaitMs = Math.round(Math.abs(delta) * 1400 + 5000);
      safetyTimerRef.current = window.setTimeout(() => {
        if (transitionTokenRef.current !== myToken) return;
        currentStageTimeRef.current = targetTime;
        syncTimeBadgeDom(targetTime);
        setSettledStageId(stage.id);
        stopAnimationLoop(true);
      }, maxWaitMs);

      const finishTransition = () => {
        if (transitionTokenRef.current !== myToken) return;
        const { end } = getBounds();
        vid.pause();
        try {
          vid.currentTime = end;
        } catch {}
        currentStageTimeRef.current = targetTime;
        syncTimeBadgeDom(targetTime);
        setSettledStageId(stage.id);
        stopAnimationLoop(true);
      };

      // Llamada síncrona dentro del evento de toque (obligatorio en iPhone iOS Safari)
      const playPromise = vid.play();
      const startTracking = () => {
        if (transitionTokenRef.current !== myToken) return;
        if (!hasSeeked && vid.readyState >= 1) applyStartSeek();

        const tickPlay = () => {
          if (transitionTokenRef.current !== myToken) return;
          if (!hasSeeked && vid.readyState >= 1) applyStartSeek();

          const { start, end, actualDur } = getBounds();
          const readyFrame =
            hasSeeked && !vid.seeking && vid.readyState >= 2 && vid.currentTime >= start - 0.25;

          if (readyFrame) {
            setIsVideoVisible(true);
            const logicalTime = isForward
              ? vid.currentTime
              : Math.max(0, actualDur - vid.currentTime);
            currentStageTimeRef.current = logicalTime;
            syncTimeBadgeDom(logicalTime);
          }

          if (hasSeeked && (vid.currentTime >= end - 0.04 || vid.ended)) {
            finishTransition();
            return;
          }
          animRafRef.current = requestAnimationFrame(tickPlay);
        };
        animRafRef.current = requestAnimationFrame(tickPlay);
      };

      if (playPromise && typeof playPromise.then === 'function') {
        playPromise
          .then(startTracking)
          .catch(() => {
            if (transitionTokenRef.current !== myToken) return;
            currentStageTimeRef.current = targetTime;
            syncTimeBadgeDom(targetTime);
            setSettledStageId(stage.id);
            stopAnimationLoop(true);
          });
      } else {
        startTracking();
      }
    },
    [animatedConfig, projectId, stopAnimationLoop, syncTimeBadgeDom]
  );

  // Recorrido continuo automático por toda la secuencia arquitectónica
  const toggleAutoTour = useCallback(() => {
    const fwd = fwdVideoRef.current;
    if (!fwd || !animatedConfig) return;

    if (isAutoTouring) {
      let nearest = animatedConfig.stages[0];
      let bestDist = Infinity;
      for (const s of animatedConfig.stages) {
        const dist = Math.abs(s.timeSec - currentStageTimeRef.current);
        if (dist < bestDist) {
          bestDist = dist;
          nearest = s;
        }
      }
      setSettledStageId(nearest.id);
      stopAnimationLoop(false);
      setIsAutoTouring(false);
      return;
    }

    stopAnimationLoop(false);
    const myToken = ++transitionTokenRef.current;

    if (revVideoRef.current) {
      revVideoRef.current.pause();
      if (revVideoRef.current.readyState === 0) revVideoRef.current.load();
    }

    setIsAutoTouring(true);
    setIsTransitioning(true);
    setActiveVideoSlot('fwd');
    setIsVideoVisible(false);

    fwd.muted = true;
    fwd.defaultMuted = true;
    fwd.playsInline = true;
    fwd.loop = true;
    try {
      fwd.playbackRate = 1.0;
    } catch {}

    const startAt = currentStageTimeRef.current;
    let hasSeeked = false;
    const applyStartSeek = () => {
      if (hasSeeked || fwd.readyState < 1 || transitionTokenRef.current !== myToken) return;
      hasSeeked = true;
      try {
        fwd.currentTime = startAt;
      } catch {}
    };

    if (fwd.readyState >= 1) {
      applyStartSeek();
    } else {
      fwd.addEventListener(
        'loadedmetadata',
        () => {
          if (transitionTokenRef.current === myToken) applyStartSeek();
        },
        { once: true }
      );
    }

    const playPromise = fwd.play();
    const startLoop = () => {
      if (transitionTokenRef.current !== myToken) return;
      if (!hasSeeked && fwd.readyState >= 1) applyStartSeek();

      const trackLoop = () => {
        if (transitionTokenRef.current !== myToken) return;
        if (!hasSeeked && fwd.readyState >= 1) applyStartSeek();

        if (hasSeeked && !fwd.seeking && fwd.readyState >= 2) {
          setIsVideoVisible(true);
          const cur = fwd.currentTime;
          currentStageTimeRef.current = cur;
          syncTimeBadgeDom(cur);
          let nearest = animatedConfig.stages[0];
          let bestDist = Infinity;
          for (const s of animatedConfig.stages) {
            const dist = Math.abs(s.timeSec - cur);
            if (dist < bestDist) {
              bestDist = dist;
              nearest = s;
            }
          }
          setSelectedId((prev) => (prev === nearest.id ? prev : nearest.id));
        }
        animRafRef.current = requestAnimationFrame(trackLoop);
      };
      animRafRef.current = requestAnimationFrame(trackLoop);
    };

    if (playPromise && typeof playPromise.then === 'function') {
      playPromise.then(startLoop).catch(() => {
        if (transitionTokenRef.current !== myToken) return;
        setIsAutoTouring(false);
        stopAnimationLoop(true);
      });
    } else {
      startLoop();
    }
  }, [animatedConfig, isAutoTouring, stopAnimationLoop, syncTimeBadgeDom]);

  const openModal = () => {
    setModalZoom(1);
    trackClarityEvent(`ampliar_plano_2d_${projectId}_${activeStage?.id || activePlan?.id}`);
    setIsModalOpen(true);
  };

  const closeModal = useCallback(() => {
    setIsModalOpen(false);
    setModalZoom(1);
  }, []);

  // ============================================================================
  // MODO 1: PLANTAS ANIMADAS INTERACTIVAS (IBIZA A14 con doble MP4 adelante/reversa + respaldo WebP)
  // ============================================================================
  if (animatedConfig && activeStage) {
    const baseStage = settledStage || activeStage;
    const stageImg =
      baseStage.frameImageUrl || baseStage.stillImageUrl || animatedConfig.posterUrl;
    const modalImageUrl =
      activeStage.mobileImageUrl ||
      activeStage.frameImageUrl ||
      activeStage.stillImageUrl ||
      animatedConfig.posterUrl;

    const handleStageTap = () => {
      const idx = animatedConfig.stages.findIndex((s) => s.id === activeStage.id);
      const next = animatedConfig.stages[(idx + 1) % animatedConfig.stages.length];
      animateVideoToStage(next);
    };

    return (
      <section
        ref={sectionRef}
        id="planos-2d"
        aria-labelledby="planos-2d-title"
        className="relative mx-auto w-full max-w-7xl scroll-mt-28 sm:scroll-mt-40 px-3 py-10 sm:px-8 sm:py-20"
        style={{ fontFamily: "'Inter', sans-serif" }}
      >
        <div className="mb-5 flex flex-col justify-between gap-3 sm:mb-9 sm:flex-row sm:items-end px-1 sm:px-0">
          <div>
            <p
              className="mb-2 sm:mb-3 flex items-center gap-2.5 sm:gap-3 text-[10px] font-medium uppercase tracking-[0.22em] sm:tracking-[0.24em]"
              style={{ color: accentColor }}
            >
              <span aria-hidden="true" className="h-px w-6 sm:w-8" style={{ backgroundColor: accentColor }} />
              <span className={isGold ? 'gold-metallic-text' : ''}>
                Distribución arquitectónica interactiva
              </span>
            </p>
            <h2 id="planos-2d-title" className="text-2xl font-medium tracking-[-0.04em] text-white sm:text-5xl">
              Plantas <span className={isGold ? 'gold-metallic-text' : ''} style={{ color: accentColor }}>Animadas.</span>
            </h2>
          </div>
          <p className="max-w-md text-xs sm:text-sm leading-relaxed text-white/60 sm:text-right">
            Toca cualquier nivel para animar la transición en vivo entre la volumetría exterior, el Primer Piso y el Segundo Piso.
          </p>
        </div>

        <div
          className="overflow-hidden rounded-2xl border bg-[#0B0B0E] sm:rounded-[24px] shadow-[0_24px_80px_rgba(0,0,0,0.65)]"
          style={{ borderColor: `${accentColor}38` }}
        >
          {/* Selector de Niveles: Grid 2x2 visible sin recortes en móvil, fila flexible en desktop */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 sm:gap-3 border-b border-white/10 bg-[#08090D]/95 p-3 sm:px-6 sm:py-4">
            <div
              role="group"
              aria-label="Seleccionar nivel animado"
              className="grid grid-cols-2 gap-1.5 sm:flex sm:flex-wrap sm:items-center sm:gap-2 w-full lg:w-auto"
            >
              {animatedConfig.stages.map((stage, index) => {
                const isActive = activeStage.id === stage.id;
                return (
                  <button
                    key={stage.id}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => animateVideoToStage(stage)}
                    className={`flex min-h-10 items-center justify-center gap-1.5 sm:gap-2 rounded-full px-3 sm:px-4 py-2 text-[10px] sm:text-[11px] font-mono uppercase tracking-[0.1em] sm:tracking-[0.14em] transition-all cursor-pointer active:scale-95 whitespace-nowrap touch-manipulation ${
                      isActive
                        ? activeBubbleClass
                        : 'apple-aqua-bubble font-semibold text-white/85 hover:text-white'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`text-[10px] ${isActive ? 'opacity-75' : ''}`}
                      style={!isActive ? { color: accentColor } : undefined}
                    >
                      {String(index + 1).padStart(2, '0')}
                    </span>
                    <span className="sm:hidden truncate">{stage.shortTitle}</span>
                    <span className="hidden sm:inline">{stage.title}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-stretch sm:justify-end gap-2 shrink-0">
              <button
                type="button"
                onClick={toggleAutoTour}
                style={isAutoTouring ? { borderColor: accentColor, color: accentColor } : undefined}
                className="apple-aqua-bubble-studio flex w-full sm:w-auto min-h-10 items-center justify-center gap-2 rounded-full px-4 py-2 text-[10px] sm:text-[11px] font-mono font-bold uppercase tracking-[0.14em] text-white transition-all cursor-pointer active:scale-95 touch-manipulation"
              >
                {isAutoTouring ? (
                  <>
                    <Pause className="h-3.5 w-3.5 fill-current" style={{ color: accentColor }} />
                    <span>Pausar secuencia</span>
                  </>
                ) : (
                  <>
                    <Play className="h-3.5 w-3.5 fill-current" style={{ color: accentColor }} />
                    <span>Reproducir secuencia</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Escenario Visual Blanco Estudio unificado (PC, iPhone y Android idénticos en 1:1) */}
          <div
            id="plano-2d-preview"
            className="relative bg-white flex flex-col items-center justify-center p-2.5 sm:p-6 overflow-hidden"
          >
            {/* En móvil va en flujo superior sin tapar la planta; en desktop flota en esquina */}
            <div className="mb-2 sm:mb-0 self-start sm:self-auto sm:absolute sm:top-5 sm:left-5 z-10 max-w-full">
              <div className="apple-aqua-bubble-studio inline-flex items-center gap-2 rounded-full px-3 py-1.5 sm:px-3.5 text-[10px] font-mono font-bold uppercase tracking-[0.12em] sm:tracking-[0.14em] text-white shadow-xl max-w-full">
                <span
                  className={`h-2 w-2 rounded-full shrink-0 ${isTransitioning || isAutoTouring ? 'animate-ping' : ''}`}
                  style={{ backgroundColor: accentColor }}
                />
                <span className="truncate">
                  {isTransitioning
                    ? `Transición → ${activeStage.title}`
                    : `${activeStage.title}${activeStage.areaLabel ? ` · ${activeStage.areaLabel}` : ''}`}
                </span>
              </div>
            </div>

            <div className="relative w-full max-w-[780px] aspect-square flex items-center justify-center">
              {/* Imagen WebP 1:1 sincronizada cuadro a cuadro con los MP4 */}
              <img
                src={encodeURI(stageImg)}
                alt={`${baseStage.title} · ${projectName}`}
                onClick={handleStageTap}
                className="relative z-0 w-full h-full object-contain cursor-pointer select-none"
              />

              {/* Video Adelante (MP4 H.264 Main + faststart) */}
              <video
                ref={fwdVideoRef}
                src={encodeURI(animatedConfig.videoUrl)}
                poster={encodeURI(animatedConfig.posterUrl)}
                muted
                playsInline
                webkit-playsinline="true"
                disablePictureInPicture
                disableRemotePlayback
                preload="auto"
                onClick={handleStageTap}
                className={`absolute inset-0 w-full h-full object-contain select-none ${
                  isVideoVisible && activeVideoSlot === 'fwd'
                    ? 'z-[2] opacity-100 cursor-pointer'
                    : 'z-[1] opacity-0 pointer-events-none'
                }`}
              />

              {/* Video Reversa (MP4 nativo hacia adelante para iPhone Safari sin seek hacia atrás) */}
              {animatedConfig.reverseVideoUrl && (
                <video
                  ref={revVideoRef}
                  src={encodeURI(animatedConfig.reverseVideoUrl)}
                  poster={encodeURI(animatedConfig.posterUrl)}
                  muted
                  playsInline
                  webkit-playsinline="true"
                  disablePictureInPicture
                  disableRemotePlayback
                  preload="auto"
                  onClick={handleStageTap}
                  className={`absolute inset-0 w-full h-full object-contain select-none ${
                    isVideoVisible && activeVideoSlot === 'rev'
                      ? 'z-[2] opacity-100 cursor-pointer'
                      : 'z-[1] opacity-0 pointer-events-none'
                  }`}
                />
              )}
            </div>

            <p className="sm:hidden mt-1.5 text-[10px] font-mono text-black/55 text-center">
              Toca la planta para animar al siguiente nivel · o amplía con zoom
            </p>

            {/* Botón ampliar con fondo oscuro sólido + acabado Aqua Bubble legible sobre blanco */}
            <button
              type="button"
              onClick={openModal}
              style={{
                backgroundColor: 'rgba(11, 12, 16, 0.92)',
                borderColor: `${accentColor}65`,
              }}
              className="apple-aqua-bubble mt-2 sm:mt-0 sm:absolute sm:right-5 sm:bottom-5 z-10 w-full sm:w-auto flex min-h-11 items-center justify-center gap-2 rounded-full border px-5 py-2 text-[11px] font-mono font-bold uppercase tracking-[0.14em] text-white shadow-2xl hover:scale-[1.03] active:scale-95 transition-all cursor-pointer touch-manipulation"
            >
              <Maximize2 aria-hidden="true" className="h-3.5 w-3.5 shrink-0" style={{ color: accentColor }} />
              <span>Ampliar y hacer zoom</span>
            </button>
          </div>

          {/* Barra inferior informativa del nivel activo */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-t border-white/10 px-3.5 py-3.5 sm:px-6 sm:py-4">
            <div className="min-w-0">
              <span className="text-[11px] sm:text-xs font-semibold text-white block">
                {activeStage.title}{' '}
                {activeStage.areaLabel && (
                  <span style={{ color: accentColor }} className="font-mono ml-1.5">
                    · {activeStage.areaLabel}
                  </span>
                )}
              </span>
              <p className="text-[11px] sm:text-xs text-white/60 mt-0.5 leading-relaxed">
                {activeStage.description}
              </p>
            </div>
            <div className="flex items-center gap-2 text-[10px] font-mono text-white/45 shrink-0">
              <Sparkles className="h-3.5 w-3.5" style={{ color: accentColor }} />
              <span ref={timeBadgeRef} className="tabular-nums">
                {projectName} · {activeStage.timeSec.toFixed(1)}s
              </span>
            </div>
          </div>
        </div>

        <FullscreenFloorPlanModal
          isOpen={isModalOpen}
          onClose={closeModal}
          ariaLabel={`Planta animada ampliada · ${projectName}`}
          projectName={projectName}
          subtitleLabel="Plantas Interactivas"
          activeTitle={`${activeStage.title}${activeStage.areaLabel ? ` · ${activeStage.areaLabel}` : ''}`}
          accentColor={accentColor}
          items={animatedConfig.stages}
          activeId={activeStage.id}
          onSelectItem={(id) => {
            const stage = animatedConfig.stages.find((s) => s.id === id);
            if (stage) {
              setModalZoom(1);
              animateVideoToStage(stage);
            }
          }}
          imageUrl={modalImageUrl}
          fallbackImageUrl={stageImg}
          imageAlt={`Planta ampliada de ${activeStage.title.toLowerCase()} · ${projectName}`}
          zoom={modalZoom}
          onChangeZoom={setModalZoom}
          lightBackdrop={true}
          activeBubbleClass={activeBubbleClass}
          isAnimatedMode={true}
        />
      </section>
    );
  }

  // ============================================================================
  // MODO 2: PLANOS ESTÁTICOS 2D TRADICIONALES (HACIENDA CLUB F22 y demás obras)
  // ============================================================================
  return (
    <section
      id="planos-2d"
      aria-labelledby="planos-2d-title"
      className="relative mx-auto w-full max-w-7xl scroll-mt-28 sm:scroll-mt-40 px-3 py-10 sm:px-8 sm:py-20"
      style={{ fontFamily: "'Inter', sans-serif" }}
    >
      <div className="mb-5 flex flex-col justify-between gap-3 sm:mb-9 sm:flex-row sm:items-end px-1 sm:px-0">
        <div>
          <p className="mb-2 sm:mb-3 flex items-center gap-2.5 sm:gap-3 text-[10px] font-medium uppercase tracking-[0.22em] sm:tracking-[0.24em]" style={{ color: accentColor }}>
            <span aria-hidden="true" className="h-px w-6 sm:w-8" style={{ backgroundColor: accentColor }} />
            <span className={isGold ? 'gold-metallic-text' : ''}>El proyecto, desde arriba</span>
          </p>
          <h2 id="planos-2d-title" className="text-2xl font-medium tracking-[-0.04em] text-white sm:text-5xl">
            Planos <span className={isGold ? 'gold-metallic-text' : ''} style={{ color: accentColor }}>2D.</span>
          </h2>
        </div>
        <p className="max-w-sm text-xs sm:text-sm leading-relaxed text-white/60 sm:text-right">
          Descubre cómo se conectan los espacios de cada nivel en una vista clara de su distribución.
        </p>
      </div>

      <div className="overflow-hidden rounded-2xl border bg-[#0B0B0E] sm:rounded-[24px]" style={{ borderColor: `${accentColor}30` }}>
        {/* Selector de nivel optimizado para móvil (3 columnas iguales en móvil, fila flexible en desktop) */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 p-2.5 sm:px-6 sm:py-4">
          <div
            role="group"
            aria-label="Seleccionar piso del plano 2D"
            className={`grid ${plans.length === 2 ? 'grid-cols-2' : plans.length === 1 ? 'grid-cols-1' : 'grid-cols-3'} sm:flex sm:flex-wrap gap-1.5 sm:gap-2 w-full sm:w-auto`}
          >
            {plans.map((plan, index) => (
              <button
                key={plan.id}
                type="button"
                aria-pressed={activePlan.id === plan.id}
                aria-controls="plano-2d-preview"
                onClick={() => {
                  setSelectedId(plan.id);
                  setFailedImage(null);
                  trackClarityEvent(`seleccionar_plano_2d_${projectId}_${plan.id}`);
                }}
                className="flex min-h-10 sm:min-h-11 items-center justify-center sm:justify-start gap-1.5 sm:gap-2 rounded-xl px-2 py-2 sm:px-4 text-[11px] sm:text-xs font-semibold transition-all focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 cursor-pointer active:scale-95 whitespace-nowrap touch-manipulation"
                style={activePlan.id === plan.id
                  ? { backgroundColor: accentColor, color: '#060608' }
                  : { backgroundColor: '#FFFFFF08', color: '#FFFFFFA6' }}
              >
                <span aria-hidden="true" className="font-mono text-[10px] opacity-65">{String(index + 1).padStart(2, '0')}</span>
                <span className="truncate">{plan.title}</span>
              </button>
            ))}
          </div>
          <span className="hidden sm:flex items-center gap-2 text-[10px] uppercase tracking-[0.16em] text-white/45 shrink-0">
            <Layers aria-hidden="true" className="h-3.5 w-3.5" /> Vista superior
          </span>
        </div>

        <div
          id="plano-2d-preview"
          className={`relative p-1.5 sm:p-6 ${hasImage ? 'bg-[#07080A]' : 'bg-[#EDEBE5]'}`}
          aria-label={`Plano 2D: ${activePlan.title}`}
        >
          {hasImage ? (
            <div className="relative flex flex-col items-center justify-center sm:min-h-[540px]">
              <img
                key={activePlan.imageUrl}
                src={encodeURI(getOptimizedWebpUrl(activePlan.imageUrl))}
                alt={`Plano ilustrado en 2D de ${activePlan.title.toLowerCase()} · ${projectName}`}
                loading="lazy"
                decoding="async"
                onClick={openModal}
                onError={(e) => {
                  const fallback = encodeURI(activePlan.imageUrl);
                  if (e.currentTarget.src !== new URL(fallback, window.location.origin).href) {
                    e.currentTarget.src = fallback;
                  } else {
                    setFailedImage(activePlan.imageUrl);
                  }
                }}
                className="w-full h-auto max-h-[68dvh] sm:max-h-[760px] object-contain rounded-xl cursor-zoom-in shadow-2xl"
              />
              {/* En desktop flota en la esquina inferior derecha sin tapar la brújula Norte; en móvil se integra debajo de la imagen */}
              <button
                type="button"
                onClick={openModal}
                className="mt-2.5 sm:mt-0 sm:absolute sm:right-3 sm:bottom-3 w-full sm:w-auto flex min-h-11 items-center justify-center gap-2 rounded-xl border border-white/15 bg-[#0B0B0E]/92 px-4 py-2.5 sm:py-2 text-xs font-semibold text-white shadow-lg backdrop-blur-md hover:bg-[#0B0B0E] active:scale-[0.99] transition-all cursor-pointer touch-manipulation"
                style={{ borderColor: `${accentColor}45` }}
              >
                <Maximize2 aria-hidden="true" className="h-4 w-4 shrink-0" style={{ color: accentColor }} />
                <span>Ampliar plano y cotas</span>
              </button>
            </div>
          ) : (
            <div className="relative flex min-h-[280px] sm:min-h-[480px] flex-col items-center justify-center border border-dashed border-[#232320]/20 px-4 py-12 sm:px-6 sm:py-16 text-center">
              <div aria-hidden="true" className="mb-5 sm:mb-6 flex h-16 w-14 sm:h-20 sm:w-16 items-center justify-center rounded-sm border border-[#232320]/15 bg-[#F9F8F4] shadow-[4px_5px_0_#23232008]">
                <ImageIcon className="h-6 w-6 sm:h-7 sm:w-7 text-[#77766F]" strokeWidth={1.25} />
              </div>
              <span className="mb-2.5 sm:mb-3 text-[10px] font-medium uppercase tracking-[0.2em] text-[#6D6B63]">{activePlan.title}</span>
              <p className="max-w-xs text-lg sm:text-2xl font-medium tracking-tight text-[#34342F]">
                {failedImage && failedImage === activePlan.imageUrl ? 'El plano no está disponible' : 'Plano ilustrado en preparación'}
              </p>
              <p className="mt-2.5 sm:mt-3 max-w-xs text-xs sm:text-sm leading-relaxed text-[#6D6B63]">
                {failedImage && failedImage === activePlan.imageUrl
                  ? 'Puedes consultar los demás niveles o volver más tarde.'
                  : 'Próximamente podrás explorar los ambientes y su distribución en este nivel.'}
              </p>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 px-3.5 py-3 sm:px-6 sm:py-4">
          <span className="text-[11px] sm:text-xs text-white/65 truncate">{projectName}</span>
          <span aria-live="polite" className="text-[11px] sm:text-xs font-medium" style={{ color: accentColor }}>
            {activePlan.title} · Plano 2D
          </span>
        </div>
      </div>

      {hasImage && (
        <FullscreenFloorPlanModal
          isOpen={isModalOpen}
          onClose={closeModal}
          ariaLabel={`Plano 2D ampliado · ${projectName}`}
          projectName={projectName}
          subtitleLabel="Plano 2D"
          activeTitle={`${activePlan.title} · Plano 2D`}
          accentColor={accentColor}
          items={plans}
          activeId={activePlan.id}
          onSelectItem={(id) => {
            setSelectedId(id);
            setModalZoom(1);
          }}
          imageUrl={activePlan.imageUrl}
          fallbackImageUrl={getOptimizedWebpUrl(activePlan.imageUrl)}
          imageAlt={`Plano ampliado de ${activePlan.title.toLowerCase()} · ${projectName}`}
          zoom={modalZoom}
          onChangeZoom={setModalZoom}
          lightBackdrop={false}
          isAnimatedMode={false}
        />
      )}
    </section>
  );
}
