import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal, flushSync } from 'react-dom';
import {
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  Compass,
  Eye,
  EyeOff,
  FastForward,
  Layers,
  Map as MapIcon,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  X,
} from 'lucide-react';
import {
  buildIbizaTransitionPlan,
  IBIZA_MINIMAP_FLOORS,
  IBIZA_VIDEO_TOUR_NODES,
  IbizaMinimapFloor,
  IbizaTourZone,
  IbizaTransitionStep,
  IbizaVideoTourNode,
} from '../../config/ibizaVideoTour';
import { trackClarityEvent } from '../../utils/clarityAnalytics';
import { useImmersiveViewport } from '../../hooks/useImmersiveViewport';

interface IbizaVideoTourSectionProps {
  projectName: string;
  accentColor?: string;
  /** Permite controlar el modal en pantalla completa desde el encabezado o Hero */
  externalFullscreen?: boolean;
  onExternalFullscreenChange?: (open: boolean) => void;
  /** Cuando es true, renderiza únicamente el visor en pantalla completa (ej. desde TourContainer) */
  onlyModal?: boolean;
}

const ZONE_TABS: { id: 'all' | IbizaTourZone; label: string }[] = [
  { id: 'all', label: 'Todos (16)' },
  { id: 'exterior', label: 'Exterior' },
  { id: 'social', label: 'Zona Social' },
  { id: 'privado', label: 'Suites & Baños' },
];

/** Bloquea el scroll del documento subyacente en iOS Safari y Android cuando el tour está en pantalla completa */
function ImmersiveViewportLock() {
  useImmersiveViewport();
  return null;
}

interface AnimatedMinimapProps {
  currentNode: IbizaVideoTourNode;
  minimapFloor: IbizaMinimapFloor;
  onSelectFloor: (floor: IbizaMinimapFloor) => void;
  onSelectNode: (nodeId: string) => void;
  accentColor: string;
  compact?: boolean;
}

const MINIMAP_DURATION_SEC = 9.57;

function IbizaAnimatedMinimap({
  currentNode,
  minimapFloor,
  onSelectFloor,
  onSelectNode,
  accentColor,
  compact = false,
}: AnimatedMinimapProps) {
  const fwdMapVideoRef = useRef<HTMLVideoElement | null>(null);
  const revMapVideoRef = useRef<HTMLVideoElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const safetyTimerRef = useRef<number | null>(null);
  const tokenRef = useRef<number>(0);
  const currentTimeRef = useRef<number>(IBIZA_MINIMAP_FLOORS[minimapFloor].timeSec);
  const lastHandledFloorRef = useRef<IbizaMinimapFloor>(minimapFloor);
  const [settledFloor, setSettledFloor] = useState<IbizaMinimapFloor>(minimapFloor);
  const [activeSlot, setActiveSlot] = useState<'fwd' | 'rev' | null>(null);
  const [isAnimatingFloor, setIsAnimatingFloor] = useState(false);
  const [isVideoVisible, setIsVideoVisible] = useState(false);

  const floorConfig = IBIZA_MINIMAP_FLOORS[minimapFloor];
  const settledFloorConfig = IBIZA_MINIMAP_FLOORS[settledFloor];

  const visiblePins = useMemo(() => {
    if (minimapFloor === 'isometria') {
      return IBIZA_VIDEO_TOUR_NODES
        .filter((node) => Boolean(node.isometricPosition))
        .map((node) => ({ node, pos: node.isometricPosition! }));
    }
    if (minimapFloor === 'planta-1') {
      return IBIZA_VIDEO_TOUR_NODES
        .filter((node) => node.floor === 'planta-1' || node.showOnPlanta1)
        .map((node) => ({ node, pos: node.minimapPosition }));
    }
    return IBIZA_VIDEO_TOUR_NODES
      .filter((node) => node.floor === 'planta-2')
      .map((node) => ({ node, pos: node.minimapPosition }));
  }, [minimapFloor]);

  const stopScrub = useCallback((hideVideo = true) => {
    tokenRef.current += 1;
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (safetyTimerRef.current !== null) {
      window.clearTimeout(safetyTimerRef.current);
      safetyTimerRef.current = null;
    }
    if (fwdMapVideoRef.current && !fwdMapVideoRef.current.paused) {
      fwdMapVideoRef.current.pause();
    }
    if (revMapVideoRef.current && !revMapVideoRef.current.paused) {
      revMapVideoRef.current.pause();
    }
    if (hideVideo) {
      setIsVideoVisible(false);
    }
    setIsAnimatingFloor(false);
  }, []);

  const animateToFloor = useCallback(
    (targetFloor: IbizaMinimapFloor) => {
      lastHandledFloorRef.current = targetFloor;
      const fromTime = currentTimeRef.current;
      const targetTime = IBIZA_MINIMAP_FLOORS[targetFloor].timeSec;
      const delta = targetTime - fromTime;

      if (Math.abs(delta) < 0.08) {
        stopScrub(true);
        currentTimeRef.current = targetTime;
        setSettledFloor(targetFloor);
        return;
      }

      const isForward = delta > 0;
      const slot: 'fwd' | 'rev' = isForward ? 'fwd' : 'rev';
      const vid = isForward ? fwdMapVideoRef.current : revMapVideoRef.current;
      const otherVid = isForward ? revMapVideoRef.current : fwdMapVideoRef.current;

      if (!vid) {
        stopScrub(true);
        currentTimeRef.current = targetTime;
        setSettledFloor(targetFloor);
        return;
      }

      stopScrub(false);
      const myToken = ++tokenRef.current;

      if (otherVid) {
        otherVid.pause();
        if (otherVid.readyState === 0) otherVid.load();
      }

      setIsVideoVisible(false);
      setActiveSlot(slot);
      setIsAnimatingFloor(true);

      vid.muted = true;
      vid.defaultMuted = true;
      vid.playsInline = true;
      vid.loop = false;
      try {
        vid.playbackRate = 1.45;
      } catch {}

      const getBounds = () => {
        const actualDur =
          vid.duration && Number.isFinite(vid.duration) && vid.duration > 1
            ? vid.duration
            : MINIMAP_DURATION_SEC;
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
        if (hasSeeked || vid.readyState < 1 || tokenRef.current !== myToken) return;
        hasSeeked = true;
        const { start } = getBounds();
        try {
          vid.currentTime = start;
        } catch {}
      };

      if (vid.readyState >= 1) {
        applyStartSeek();
      } else {
        vid.addEventListener(
          'loadedmetadata',
          () => {
            if (tokenRef.current === myToken) applyStartSeek();
          },
          { once: true }
        );
      }

      const maxWaitMs = Math.round(Math.abs(delta) * 1400 + 4500);
      safetyTimerRef.current = window.setTimeout(() => {
        if (tokenRef.current !== myToken) return;
        currentTimeRef.current = targetTime;
        setSettledFloor(targetFloor);
        stopScrub(true);
      }, maxWaitMs);

      const finishTransition = () => {
        if (tokenRef.current !== myToken) return;
        const { end } = getBounds();
        vid.pause();
        try {
          vid.currentTime = end;
        } catch {}
        currentTimeRef.current = targetTime;
        setSettledFloor(targetFloor);
        stopScrub(true);
      };

      const playPromise = vid.play();
      const startTracking = () => {
        if (tokenRef.current !== myToken) return;
        if (!hasSeeked && vid.readyState >= 1) applyStartSeek();

        const tickPlay = () => {
          if (tokenRef.current !== myToken) return;
          if (!hasSeeked && vid.readyState >= 1) applyStartSeek();

          const { start, end, actualDur } = getBounds();
          const readyFrame =
            hasSeeked && !vid.seeking && vid.readyState >= 2 && vid.currentTime >= start - 0.25;

          if (readyFrame) {
            setIsVideoVisible(true);
            currentTimeRef.current = isForward
              ? vid.currentTime
              : Math.max(0, actualDur - vid.currentTime);
          }

          if (hasSeeked && (vid.currentTime >= end - 0.04 || vid.ended)) {
            finishTransition();
            return;
          }
          rafRef.current = requestAnimationFrame(tickPlay);
        };
        rafRef.current = requestAnimationFrame(tickPlay);
      };

      if (playPromise && typeof playPromise.then === 'function') {
        playPromise
          .then(startTracking)
          .catch(() => {
            if (tokenRef.current !== myToken) return;
            currentTimeRef.current = targetTime;
            setSettledFloor(targetFloor);
            stopScrub(true);
          });
      } else {
        startTracking();
      }
    },
    [stopScrub]
  );

  // Sincroniza cambios de piso disparados externamente (ej. al cambiar de ambiente en el tour)
  useEffect(() => {
    if (lastHandledFloorRef.current === minimapFloor) return;
    animateToFloor(minimapFloor);
  }, [minimapFloor, animateToFloor]);

  useEffect(() => () => stopScrub(true), [stopScrub]);

  return (
    <div className="flex flex-col gap-2.5">
      {/* Selector de Nivel sobre doble MP4 adelante/reversa (Isometría · Planta 1 · Planta 2) */}
      <div className="grid grid-cols-3 gap-1 rounded-xl border border-white/10 bg-white/[0.05] p-1">
        {(Object.keys(IBIZA_MINIMAP_FLOORS) as IbizaMinimapFloor[]).map((floorKey) => {
          const cfg = IBIZA_MINIMAP_FLOORS[floorKey];
          const isSelected = minimapFloor === floorKey;
          return (
            <button
              key={floorKey}
              type="button"
              onClick={() => {
                animateToFloor(floorKey);
                onSelectFloor(floorKey);
              }}
              className={`min-h-10 sm:min-h-8 rounded-lg px-1.5 py-1 text-[10px] font-mono font-bold uppercase tracking-wider transition-all flex items-center justify-center gap-1 cursor-pointer touch-manipulation active:scale-95 whitespace-nowrap ${
                isSelected ? 'apple-aqua-bubble-lime text-black' : 'text-white/75 hover:text-white'
              }`}
            >
              <Layers className="w-3 h-3 shrink-0" />
              <span>{cfg.shortLabel}</span>
            </button>
          );
        })}
      </div>

      {/* Lienzo cuadrado respaldado por WebP + doble video nativo adelante/reversa */}
      <div
        className={`relative mx-auto w-full overflow-hidden rounded-2xl border border-white/15 bg-white shadow-inner ${
          compact ? 'max-w-[min(92vw,380px)] aspect-square' : 'max-w-[340px] aspect-square'
        }`}
      >
        <img
          src={encodeURI(settledFloorConfig.imageUrl)}
          alt={settledFloorConfig.label}
          className="absolute inset-0 z-0 h-full w-full object-contain select-none pointer-events-none"
        />

        <video
          ref={fwdMapVideoRef}
          src={encodeURI('/IBIZA A14/web/iso-planta-fwd.mp4')}
          poster={encodeURI(settledFloorConfig.imageUrl)}
          muted
          playsInline
          webkit-playsinline="true"
          disablePictureInPicture
          disableRemotePlayback
          preload="auto"
          className={`absolute inset-0 h-full w-full object-contain select-none pointer-events-none ${
            isVideoVisible && activeSlot === 'fwd' ? 'z-[2] opacity-100' : 'z-[1] opacity-0'
          }`}
        />

        <video
          ref={revMapVideoRef}
          src={encodeURI('/IBIZA A14/web/iso-planta-rev.mp4')}
          poster={encodeURI(settledFloorConfig.imageUrl)}
          muted
          playsInline
          webkit-playsinline="true"
          disablePictureInPicture
          disableRemotePlayback
          preload="auto"
          className={`absolute inset-0 h-full w-full object-contain select-none pointer-events-none ${
            isVideoVisible && activeSlot === 'rev' ? 'z-[2] opacity-100' : 'z-[1] opacity-0'
          }`}
        />

        {/* Indicador sutil de piso activo */}
        <div className="pointer-events-none absolute top-2 left-2 z-10 flex items-center gap-1.5 rounded-full bg-black/80 px-2.5 py-1 text-[9px] font-mono font-bold uppercase tracking-wider text-white shadow">
          <span
            className={`h-1.5 w-1.5 rounded-full ${isAnimatingFloor ? 'animate-ping' : ''}`}
            style={{ backgroundColor: accentColor }}
          />
          <span>{isAnimatingFloor ? `Cambiando a ${floorConfig.shortLabel}...` : floorConfig.shortLabel}</span>
        </div>

        {/* Pines interactivos por espacio */}
        <div
          className={`transition-opacity duration-200 ${
            isAnimatingFloor ? 'opacity-0 pointer-events-none' : 'opacity-100'
          }`}
        >
          {visiblePins.map(({ node, pos }) => {
            const isActive = currentNode.id === node.id;
            return (
              <div
                key={`${minimapFloor}-${node.id}`}
                className="absolute z-20 -translate-x-1/2 -translate-y-1/2 group/pin"
                style={{ left: `${pos.x}%`, top: `${pos.y}%` }}
              >
                <button
                  type="button"
                  onClick={() => onSelectNode(node.id)}
                  title={`${node.code} · ${node.title}`}
                  aria-label={`Ir a ${node.code} ${node.title}`}
                  className={`flex items-center justify-center cursor-pointer touch-manipulation active:scale-90 ${
                    compact ? 'h-8 w-8 sm:h-9 sm:w-9' : 'h-11 w-11 sm:h-9 sm:w-9'
                  }`}
                >
                  <span
                    className={`flex items-center justify-center rounded-full border-2 font-mono font-black transition-all shadow-md ${
                      compact
                        ? isActive
                          ? 'h-5 w-5 text-[8.5px] scale-115 text-black'
                          : 'h-4 w-4 text-[7.5px] bg-[#08090D]/90 text-white hover:scale-110'
                        : isActive
                        ? 'h-6 w-6 text-[9px] sm:text-[8px] scale-115 text-black'
                        : 'h-5 w-5 text-[9px] sm:text-[8px] bg-[#08090D]/90 text-white hover:scale-110'
                    }`}
                    style={
                      isActive
                        ? {
                            backgroundColor: accentColor,
                            borderColor: '#FFFFFF',
                            boxShadow: `0 0 14px ${accentColor}`,
                          }
                        : {
                            borderColor: 'rgba(255,255,255,0.9)',
                          }
                    }
                  >
                    {node.code}
                  </span>
                </button>

                {/* Tooltip flotante en desktop */}
                <div className="hidden sm:block pointer-events-none absolute bottom-full left-1/2 mb-1 -translate-x-1/2 whitespace-nowrap rounded-lg border border-white/20 bg-black/95 px-2 py-1 text-[10px] font-mono font-semibold text-white opacity-0 shadow-xl transition-opacity group-hover/pin:opacity-100 z-30">
                  {node.code} · {node.shortTitle}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Pie informativo del plano */}
      <div className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-[10px] font-mono text-white/70">
        <span className="truncate font-semibold text-white">
          {currentNode.code} · {currentNode.shortTitle}
        </span>
        <span className="shrink-0 text-white/50">{floorConfig.areaLabel}</span>
      </div>
    </div>
  );
}

const INITIAL_NODE = IBIZA_VIDEO_TOUR_NODES[0];
const INITIAL_STEP: IbizaTransitionStep = {
  fromNodeId: INITIAL_NODE.id,
  toNodeId: INITIAL_NODE.id,
  videoUrl: INITIAL_NODE.videoUrl,
  direction: 'direct',
  playbackRate: 1.0,
};

export const IbizaVideoTourSection: React.FC<IbizaVideoTourSectionProps> = ({
  projectName,
  accentColor = '#9CD01A',
  externalFullscreen,
  onExternalFullscreenChange,
  onlyModal = false,
}) => {
  const [currentNodeId, setCurrentNodeId] = useState<string>(INITIAL_NODE.id);
  const [flightQueue, setFlightQueue] = useState<IbizaTransitionStep[]>([INITIAL_STEP]);
  const [flightIndex, setFlightIndex] = useState<number>(0);
  const [activeSlot, setActiveSlot] = useState<0 | 1>(0);
  const [slotUrls, setSlotUrls] = useState<[string, string]>([
    INITIAL_NODE.videoUrl,
    IBIZA_VIDEO_TOUR_NODES[1]?.videoUrl || INITIAL_NODE.videoUrl,
  ]);
  const [slotReady, setSlotReady] = useState<[boolean, boolean]>([false, false]);
  const [flightToken, setFlightToken] = useState<number>(0);

  const [zoneFilter, setZoneFilter] = useState<'all' | IbizaTourZone>('all');
  const [minimapFloor, setMinimapFloor] = useState<IbizaMinimapFloor>('isometria');
  const [isPlaying, setIsPlaying] = useState(false);
  const [isClipEnded, setIsClipEnded] = useState(false);
  const [isAutoGuided, setIsAutoGuided] = useState(false);
  const [internalFullscreen, setInternalFullscreen] = useState(false);
  const [isMobileMapOpen, setIsMobileMapOpen] = useState(false);
  const [isDesktopMapVisible, setIsDesktopMapVisible] = useState(true);
  const [isFullscreenMapOpen, setIsFullscreenMapOpen] = useState(true);
  const [isHudHidden, setIsHudHidden] = useState(false);
  const [isNativeFullscreen, setIsNativeFullscreen] = useState(false);
  const [fullscreenFit, setFullscreenFit] = useState<'auto' | 'contain' | 'cover'>('auto');
  const [shouldPreloadNext, setShouldPreloadNext] = useState(false);
  const [isConstrainedNetwork, setIsConstrainedNetwork] = useState(false);

  const isFullscreen = externalFullscreen !== undefined ? externalFullscreen : internalFullscreen;
  const setFullscreen = useCallback(
    (open: boolean) => {
      if (onExternalFullscreenChange) {
        onExternalFullscreenChange(open);
      } else {
        setInternalFullscreen(open);
      }
    },
    [onExternalFullscreenChange]
  );

  const sectionRef = useRef<HTMLElement | null>(null);
  const fullscreenContainerRef = useRef<HTMLDivElement | null>(null);
  const slot0Ref = useRef<HTMLVideoElement | null>(null);
  const slot1Ref = useRef<HTMLVideoElement | null>(null);
  const progressFillRef = useRef<HTMLDivElement | null>(null);
  const chipsContainerRef = useRef<HTMLDivElement | null>(null);
  const userPausedRef = useRef(false);
  const hasAutoStartedRef = useRef(false);
  const pendingAutoPlayRef = useRef(false);
  const wasNativeFsRef = useRef(false);
  const currentProgressRatioRef = useRef(0);
  const loadedUrlsRef = useRef<[string, string]>([
    INITIAL_NODE.videoUrl,
    IBIZA_VIDEO_TOUR_NODES[1]?.videoUrl || INITIAL_NODE.videoUrl,
  ]);
  const lastPlayedKeyRef = useRef<string>('');

  const getSlotVideo = useCallback(
    (slot: 0 | 1) => (slot === 0 ? slot0Ref.current : slot1Ref.current),
    []
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const isTouch = window.matchMedia('(pointer: coarse)').matches;
    const saveData = Boolean((navigator as any).connection?.saveData);
    setIsConstrainedNetwork(isTouch || saveData);
  }, []);

  // Sincroniza el estado de la API nativa de pantalla completa del navegador (Desktop y Android Chrome)
  useEffect(() => {
    const syncNativeFs = () => {
      const docAny = document as any;
      const fsEl = document.fullscreenElement || docAny.webkitFullscreenElement;
      const active = Boolean(fsEl);
      setIsNativeFullscreen(active);
      if (wasNativeFsRef.current && !active && isFullscreen) {
        setFullscreen(false);
      }
      wasNativeFsRef.current = active;
    };
    document.addEventListener('fullscreenchange', syncNativeFs);
    document.addEventListener('webkitfullscreenchange', syncNativeFs as EventListener);
    return () => {
      document.removeEventListener('fullscreenchange', syncNativeFs);
      document.removeEventListener('webkitfullscreenchange', syncNativeFs as EventListener);
    };
  }, [isFullscreen, setFullscreen]);

  const enterNativeFullscreen = useCallback(() => {
    const el = fullscreenContainerRef.current as any;
    if (!el) return;
    try {
      if (typeof el.requestFullscreen === 'function') {
        void el.requestFullscreen().catch(() => {});
      } else if (typeof el.webkitRequestFullscreen === 'function') {
        el.webkitRequestFullscreen();
      }
    } catch {
      // iPhone Safari usa el visor fixed 100dvh automáticamente
    }
  }, []);

  const exitNativeFullscreen = useCallback(async () => {
    const docAny = document as any;
    try {
      if (document.fullscreenElement && document.exitFullscreen) {
        await document.exitFullscreen();
      } else if (docAny.webkitFullscreenElement && docAny.webkitExitFullscreen) {
        await docAny.webkitExitFullscreen();
      }
    } catch {
      // Ignorar si ya salió
    }
  }, []);

  const openFullscreenExperience = useCallback(() => {
    trackClarityEvent('abrir_ibiza_tour_pantalla_completa');
    setIsHudHidden(false);
    flushSync(() => {
      setFullscreen(true);
    });
    enterNativeFullscreen();
  }, [setFullscreen, enterNativeFullscreen]);

  const closeFullscreenExperience = useCallback(() => {
    setIsMobileMapOpen(false);
    setIsHudHidden(false);
    void exitNativeFullscreen();
    setFullscreen(false);
  }, [exitNativeFullscreen, setFullscreen]);

  const currentIndex = useMemo(
    () => Math.max(0, IBIZA_VIDEO_TOUR_NODES.findIndex((n) => n.id === currentNodeId)),
    [currentNodeId]
  );
  const currentNode = IBIZA_VIDEO_TOUR_NODES[currentIndex] || IBIZA_VIDEO_TOUR_NODES[0];
  const nextSequentialNode =
    IBIZA_VIDEO_TOUR_NODES[(currentIndex + 1) % IBIZA_VIDEO_TOUR_NODES.length];

  const currentStep = flightQueue[flightIndex] || INITIAL_STEP;
  const finalTargetNodeId = flightQueue[flightQueue.length - 1]?.toNodeId || currentNodeId;
  const finalTargetNode = useMemo(
    () => IBIZA_VIDEO_TOUR_NODES.find((n) => n.id === finalTargetNodeId) || currentNode,
    [finalTargetNodeId, currentNode]
  );

  const isMultiStepFlight = flightQueue.length > 1;
  const isReverseFlight = currentStep.direction === 'reverse';
  const isInActiveFlight = !isClipEnded && (isMultiStepFlight || isReverseFlight);
  const isActiveSlotReady = slotReady[activeSlot];

  const filteredNodes = useMemo(
    () =>
      zoneFilter === 'all'
        ? IBIZA_VIDEO_TOUR_NODES
        : IBIZA_VIDEO_TOUR_NODES.filter((node) => node.zone === zoneFilter),
    [zoneFilter]
  );

  // Sincroniza el piso mostrado en el minimapa animado cuando cambia el espacio actual
  useEffect(() => {
    setMinimapFloor(currentNode.floor);
  }, [currentNode.floor]);

  // Centra horizontalmente el chip activo dentro del carrusel sin alterar el scroll vertical de la página
  useEffect(() => {
    const container = chipsContainerRef.current;
    if (!container) return;
    const activeChip = container.querySelector<HTMLElement>(`[data-node-id="${currentNodeId}"]`);
    if (!activeChip) return;
    const targetLeft =
      activeChip.offsetLeft - container.clientWidth / 2 + activeChip.clientWidth / 2;
    container.scrollTo({ left: Math.max(0, targetLeft), behavior: 'smooth' });
  }, [currentNodeId, zoneFilter, isFullscreen]);

  const attemptPlay = useCallback((vid: HTMLVideoElement, rate = 1.0) => {
    vid.muted = true;
    vid.defaultMuted = true;
    vid.playsInline = true;
    try {
      vid.playbackRate = rate;
    } catch {
      // Algunos navegadores ajustan playbackRate tras loadedmetadata
    }
    const playPromise = vid.play();
    if (playPromise && typeof playPromise.then === 'function') {
      playPromise
        .then(() => {
          pendingAutoPlayRef.current = false;
          try {
            vid.playbackRate = rate;
          } catch {}
          setIsPlaying(true);
        })
        .catch(() => {
          setIsPlaying(false);
        });
    }
  }, []);

  // Precarga en el slot inactivo el siguiente tramo de vuelo (o el siguiente nodo del recorrido)
  const desiredPreloadUrl = useMemo(() => {
    const nextStep = flightQueue[flightIndex + 1];
    if (nextStep) return nextStep.videoUrl;
    if (shouldPreloadNext) return nextSequentialNode.videoUrl;
    return slotUrls[activeSlot === 0 ? 1 : 0];
  }, [flightQueue, flightIndex, shouldPreloadNext, nextSequentialNode.videoUrl, slotUrls, activeSlot]);

  useEffect(() => {
    const inactiveSlot: 0 | 1 = activeSlot === 0 ? 1 : 0;
    if (!desiredPreloadUrl || slotUrls[inactiveSlot] === desiredPreloadUrl) return;
    setSlotUrls((prev) => {
      const next: [string, string] = [prev[0], prev[1]];
      next[inactiveSlot] = desiredPreloadUrl;
      return next;
    });
    setSlotReady((prev) => {
      const next: [boolean, boolean] = [prev[0], prev[1]];
      next[inactiveSlot] = false;
      return next;
    });
  }, [desiredPreloadUrl, activeSlot, slotUrls]);

  // Al cambiar entre vista embebida y pantalla completa, los <video> se remontan; resetear tracker
  useEffect(() => {
    lastPlayedKeyRef.current = '';
    loadedUrlsRef.current = ['', ''];
    setSlotReady([false, false]);
  }, [isFullscreen]);

  // Efecto principal de reproducción del tramo activo en el slot activo (doble buffer sin parpadeos)
  useEffect(() => {
    const vid = getSlotVideo(activeSlot);
    if (!vid) return;

    const inactiveSlot: 0 | 1 = activeSlot === 0 ? 1 : 0;
    const inactiveVid = getSlotVideo(inactiveSlot);
    if (inactiveVid && !inactiveVid.paused) {
      inactiveVid.pause();
    }

    const playKey = `${flightToken}:${flightIndex}:${activeSlot}:${currentStep.videoUrl}`;
    const urlChangedInDom = loadedUrlsRef.current[activeSlot] !== currentStep.videoUrl;

    if (lastPlayedKeyRef.current === playKey) {
      try {
        vid.playbackRate = currentStep.playbackRate;
      } catch {}
      return;
    }
    lastPlayedKeyRef.current = playKey;

    setIsClipEnded(false);
    currentProgressRatioRef.current = 0;
    if (progressFillRef.current) {
      progressFillRef.current.style.width = '0%';
    }

    const shouldPlayNow = hasAutoStartedRef.current || isFullscreen;
    pendingAutoPlayRef.current = shouldPlayNow;

    if (urlChangedInDom) {
      loadedUrlsRef.current[activeSlot] = currentStep.videoUrl;
      vid.pause();
      vid.load();
    }

    try {
      vid.currentTime = 0;
    } catch {
      // iOS Safari puede lanzar InvalidStateError antes de loadedmetadata
    }

    if (shouldPlayNow) {
      attemptPlay(vid, currentStep.playbackRate);
    }
  }, [activeSlot, flightIndex, flightToken, currentStep, isFullscreen, getSlotVideo, attemptPlay]);

  // Pausar video si el usuario sale de la sección al hacer scroll, y auto-iniciar 00 al llegar por primera vez
  useEffect(() => {
    const el = sectionRef.current;
    if (!el || isFullscreen || onlyModal) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        const vid = getSlotVideo(activeSlot);
        if (!vid) return;

        if (entry.isIntersecting) {
          setShouldPreloadNext(true);
          if (!hasAutoStartedRef.current) {
            hasAutoStartedRef.current = true;
            userPausedRef.current = false;
            pendingAutoPlayRef.current = true;
            attemptPlay(vid, currentStep.playbackRate);
          } else if (!userPausedRef.current && !isClipEnded && vid.paused) {
            attemptPlay(vid, currentStep.playbackRate);
          }
        } else if (!vid.paused) {
          vid.pause();
          setIsPlaying(false);
        }
      },
      { threshold: 0.2 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [isFullscreen, isClipEnded, onlyModal, activeSlot, currentStep.playbackRate, getSlotVideo, attemptPlay]);

  // Inicia una secuencia de vuelo (1 o más tramos) aprovechando el slot pre-cargado si coincide
  const startTransitionPlan = useCallback(
    (steps: IbizaTransitionStep[]) => {
      if (steps.length === 0) return;
      const firstStep = steps[0];
      hasAutoStartedRef.current = true;
      userPausedRef.current = false;
      pendingAutoPlayRef.current = true;
      setShouldPreloadNext(true);
      setIsClipEnded(false);

      const inactiveSlot: 0 | 1 = activeSlot === 0 ? 1 : 0;
      let nextActiveSlot: 0 | 1 = activeSlot;

      if (slotUrls[inactiveSlot] === firstStep.videoUrl && slotUrls[activeSlot] !== firstStep.videoUrl) {
        nextActiveSlot = inactiveSlot;
        setActiveSlot(inactiveSlot);
      } else if (slotUrls[activeSlot] !== firstStep.videoUrl) {
        setSlotUrls((prev) => {
          const updated: [string, string] = [prev[0], prev[1]];
          updated[activeSlot] = firstStep.videoUrl;
          return updated;
        });
        setSlotReady((prev) => {
          const updated: [boolean, boolean] = [prev[0], prev[1]];
          updated[activeSlot] = false;
          return updated;
        });
      }

      // Precargar el segundo tramo en el otro slot si es vuelo de múltiples tramos
      if (steps[1]) {
        const otherSlot: 0 | 1 = nextActiveSlot === 0 ? 1 : 0;
        setSlotUrls((prev) => {
          const updated: [string, string] = [prev[0], prev[1]];
          updated[otherSlot] = steps[1].videoUrl;
          return updated;
        });
        setSlotReady((prev) => {
          const updated: [boolean, boolean] = [prev[0], prev[1]];
          updated[otherSlot] = prev[otherSlot] && loadedUrlsRef.current[otherSlot] === steps[1].videoUrl;
          return updated;
        });
      }

      setFlightQueue(steps);
      setFlightIndex(0);
      setFlightToken((t) => t + 1);
      setCurrentNodeId(firstStep.toNodeId);
    },
    [activeSlot, slotUrls]
  );

  // Salto directo al destino final (interrumpe vuelos largos si el usuario hace clic de nuevo o pulsa "Ir directo")
  const jumpDirectToTarget = useCallback(
    (targetId: string, source = 'direct') => {
      const targetNode = IBIZA_VIDEO_TOUR_NODES.find((n) => n.id === targetId);
      if (!targetNode) return;
      trackClarityEvent(`ibiza_tour_${source}_${targetNode.id}`);
      startTransitionPlan([
        {
          fromNodeId: currentNodeId,
          toNodeId: targetNode.id,
          videoUrl: targetNode.videoUrl,
          direction: 'direct',
          playbackRate: 1.0,
        },
      ]);
    },
    [currentNodeId, startTransitionPlan]
  );

  const navigateToNode = useCallback(
    (targetId: string, source = 'button') => {
      const target = IBIZA_VIDEO_TOUR_NODES.find((n) => n.id === targetId);
      if (!target) return;
      trackClarityEvent(`ibiza_tour_${source}_${target.id}`);

      // Si ya estamos volando hacia este mismo destino en un vuelo largo, saltar directo
      if (!isClipEnded && flightQueue.length > 1 && target.id === finalTargetNodeId) {
        jumpDirectToTarget(target.id, `${source}_skip`);
        return;
      }

      // Determinar el nodo más cercano si interrumpimos otro vuelo a mitad de camino
      const inFlight = !isClipEnded && isPlaying;
      const effectiveFromId = inFlight
        ? currentProgressRatioRef.current < 0.45
          ? currentStep.fromNodeId
          : currentStep.toNodeId
        : currentNodeId;

      const plan = buildIbizaTransitionPlan(effectiveFromId, target.id);

      // Si el primer tramo del nuevo plan es exactamente el clip que ya está sonando, continuar sin reiniciar
      if (
        inFlight &&
        plan.steps.length > 0 &&
        plan.steps[0].videoUrl === currentStep.videoUrl &&
        plan.steps[0].direction === currentStep.direction
      ) {
        const vid = getSlotVideo(activeSlot);
        if (vid) {
          try {
            vid.playbackRate = plan.steps[0].playbackRate;
          } catch {}
        }
        setFlightQueue(plan.steps);
        setFlightIndex(0);
        setCurrentNodeId(plan.steps[0].toNodeId);
        return;
      }

      startTransitionPlan(plan.steps);
    },
    [
      isClipEnded,
      flightQueue.length,
      finalTargetNodeId,
      isPlaying,
      currentStep,
      currentNodeId,
      activeSlot,
      getSlotVideo,
      jumpDirectToTarget,
      startTransitionPlan,
    ]
  );

  const handlePrev = useCallback(() => {
    const prevIdx = (currentIndex - 1 + IBIZA_VIDEO_TOUR_NODES.length) % IBIZA_VIDEO_TOUR_NODES.length;
    navigateToNode(IBIZA_VIDEO_TOUR_NODES[prevIdx].id, 'prev');
  }, [currentIndex, navigateToNode]);

  const handleNext = useCallback(() => {
    const nextIdx = (currentIndex + 1) % IBIZA_VIDEO_TOUR_NODES.length;
    navigateToNode(IBIZA_VIDEO_TOUR_NODES[nextIdx].id, 'next');
  }, [currentIndex, navigateToNode]);

  const handleReplay = useCallback(() => {
    jumpDirectToTarget(currentNode.id, 'replay');
  }, [currentNode.id, jumpDirectToTarget]);

  const handleTogglePlay = useCallback(() => {
    const vid = getSlotVideo(activeSlot);
    if (!vid) return;
    hasAutoStartedRef.current = true;

    if (isClipEnded) {
      handleReplay();
      return;
    }
    if (vid.paused) {
      userPausedRef.current = false;
      pendingAutoPlayRef.current = true;
      attemptPlay(vid, currentStep.playbackRate);
    } else {
      userPausedRef.current = true;
      pendingAutoPlayRef.current = false;
      vid.pause();
      setIsPlaying(false);
    }
  }, [activeSlot, getSlotVideo, isClipEnded, handleReplay, attemptPlay, currentStep.playbackRate]);

  const handleToggleGuided = useCallback(() => {
    setIsAutoGuided((prev) => {
      const nextState = !prev;
      if (nextState) {
        hasAutoStartedRef.current = true;
        userPausedRef.current = false;
        pendingAutoPlayRef.current = true;
        const vid = getSlotVideo(activeSlot);
        if (vid && (vid.paused || isClipEnded)) {
          if (isClipEnded) {
            const nextIdx = (currentIndex + 1) % IBIZA_VIDEO_TOUR_NODES.length;
            const target = IBIZA_VIDEO_TOUR_NODES[nextIdx];
            const plan = buildIbizaTransitionPlan(currentNodeId, target.id);
            startTransitionPlan(plan.steps);
          } else {
            setIsClipEnded(false);
            attemptPlay(vid, currentStep.playbackRate);
          }
        }
      }
      return nextState;
    });
  }, [
    activeSlot,
    getSlotVideo,
    isClipEnded,
    currentIndex,
    currentNodeId,
    currentStep.playbackRate,
    startTransitionPlan,
    attemptPlay,
  ]);

  const handleSlotEnded = useCallback(
    (slot: 0 | 1) => {
      if (slot !== activeSlot) return;

      if (progressFillRef.current) progressFillRef.current.style.width = '100%';
      currentProgressRatioRef.current = 1;

      const nextFlightIdx = flightIndex + 1;
      if (nextFlightIdx < flightQueue.length) {
        // Avanzar al siguiente tramo del vuelo continuo usando el otro buffer pre-cargado
        const nextStep = flightQueue[nextFlightIdx];
        const nextSlot: 0 | 1 = activeSlot === 0 ? 1 : 0;

        if (slotUrls[nextSlot] !== nextStep.videoUrl) {
          setSlotUrls((prev) => {
            const updated: [string, string] = [prev[0], prev[1]];
            updated[nextSlot] = nextStep.videoUrl;
            return updated;
          });
        }

        setActiveSlot(nextSlot);
        setFlightIndex(nextFlightIdx);
        setCurrentNodeId(nextStep.toNodeId);
        return;
      }

      // Último tramo del vuelo terminado
      if (isAutoGuided) {
        const nextIdx = (currentIndex + 1) % IBIZA_VIDEO_TOUR_NODES.length;
        const nextTarget = IBIZA_VIDEO_TOUR_NODES[nextIdx];
        const plan = buildIbizaTransitionPlan(currentStep.toNodeId, nextTarget.id);
        startTransitionPlan(plan.steps);
      } else {
        pendingAutoPlayRef.current = false;
        setIsPlaying(false);
        setIsClipEnded(true);
      }
    },
    [
      activeSlot,
      flightIndex,
      flightQueue,
      slotUrls,
      isAutoGuided,
      currentIndex,
      currentStep.toNodeId,
      startTransitionPlan,
    ]
  );

  // Atajos de teclado en pantalla completa
  useEffect(() => {
    if (!isFullscreen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeFullscreenExperience();
      } else if (e.key === 'ArrowRight') {
        handleNext();
      } else if (e.key === 'ArrowLeft') {
        handlePrev();
      } else if (e.key === ' ' && (e.target as HTMLElement)?.tagName !== 'BUTTON') {
        e.preventDefault();
        handleTogglePlay();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isFullscreen, closeFullscreenExperience, handleNext, handlePrev, handleTogglePlay]);

  const renderDoubleBufferedVideos = (objectFitClass: string, onVideoClick: () => void) => (
    <>
      {([0, 1] as const).map((slot) => {
        const isCurrentSlot = activeSlot === slot;
        const url = slotUrls[slot];
        const isPreloadSlot = !isCurrentSlot;
        const preloadMode =
          isPreloadSlot && flightQueue[flightIndex + 1]
            ? 'auto'
            : isPreloadSlot && isConstrainedNetwork && !isAutoGuided
            ? 'metadata'
            : 'auto';

        return (
          <video
            key={`video-slot-${slot}`}
            ref={slot === 0 ? slot0Ref : slot1Ref}
            src={encodeURI(url)}
            muted
            playsInline
            webkit-playsinline="true"
            disablePictureInPicture
            disableRemotePlayback
            controlsList="nodownload noplaybackrate"
            preload={preloadMode}
            onLoadedData={() => {
              loadedUrlsRef.current[slot] = url;
              setSlotReady((prev) => {
                if (prev[slot]) return prev;
                const next: [boolean, boolean] = [prev[0], prev[1]];
                next[slot] = true;
                return next;
              });
            }}
            onCanPlay={() => {
              loadedUrlsRef.current[slot] = url;
              setSlotReady((prev) => {
                if (prev[slot]) return prev;
                const next: [boolean, boolean] = [prev[0], prev[1]];
                next[slot] = true;
                return next;
              });
              if (isCurrentSlot) {
                const vid = getSlotVideo(slot);
                if (vid && pendingAutoPlayRef.current && vid.paused && !userPausedRef.current) {
                  attemptPlay(vid, currentStep.playbackRate);
                }
              }
            }}
            onPlay={() => {
              if (isCurrentSlot) setIsPlaying(true);
            }}
            onPause={() => {
              if (isCurrentSlot) setIsPlaying(false);
            }}
            onTimeUpdate={() => {
              if (!isCurrentSlot) return;
              const vid = getSlotVideo(slot);
              if (!vid || !vid.duration || !progressFillRef.current) return;
              const ratio = Math.min(1, Math.max(0, vid.currentTime / vid.duration));
              currentProgressRatioRef.current = ratio;
              const totalPct =
                flightQueue.length > 1
                  ? ((flightIndex + ratio) / flightQueue.length) * 100
                  : ratio * 100;
              progressFillRef.current.style.width = `${totalPct.toFixed(1)}%`;
            }}
            onEnded={() => handleSlotEnded(slot)}
            onClick={isCurrentSlot ? onVideoClick : undefined}
            className={`absolute inset-0 h-full w-full ${objectFitClass} transition-opacity duration-200 ${
              isCurrentSlot
                ? `z-[2] cursor-pointer ${isActiveSlotReady ? 'opacity-100' : 'opacity-75'}`
                : 'z-[1] opacity-0 pointer-events-none'
            }`}
          />
        );
      })}
    </>
  );

  const renderFlightStatusBadge = () => {
    if (!isInActiveFlight) return null;
    const progressLabel = isMultiStepFlight ? ` (${flightIndex + 1}/${flightQueue.length})` : '';
    const actionText =
      flightQueue[0]?.direction === 'reverse'
        ? `↩ Retrocediendo a ${finalTargetNode.code} · ${finalTargetNode.shortTitle}${progressLabel}`
        : `→ Viajando a ${finalTargetNode.code} · ${finalTargetNode.shortTitle}${progressLabel}`;

    return (
      <div className="pointer-events-auto inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-black/80 backdrop-blur-xl px-3 py-1 text-[10px] font-mono font-bold uppercase tracking-wider text-white shadow-xl">
        <span className="h-1.5 w-1.5 rounded-full animate-ping shrink-0" style={{ backgroundColor: accentColor }} />
        <span className="truncate max-w-[180px] sm:max-w-none">{actionText}</span>
        {isMultiStepFlight && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              jumpDirectToTarget(finalTargetNode.id, 'skip_direct');
            }}
            className="ml-1 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[9px] font-black text-black cursor-pointer active:scale-95 touch-manipulation"
            style={{ backgroundColor: accentColor }}
          >
            <FastForward className="h-2.5 w-2.5" />
            <span>Ir directo</span>
          </button>
        )}
      </div>
    );
  };

  const renderTransportControls = (
    compactLayout: boolean,
    desktopMapCollapsed = false,
    onOpenDesktopMap?: () => void
  ) => (
    <div className="flex items-center gap-1.5">
      <button
        type="button"
        onClick={handlePrev}
        aria-label="Espacio anterior"
        className="flex h-10 w-10 sm:h-9 sm:w-9 items-center justify-center rounded-full border border-white/25 bg-black/75 backdrop-blur-md text-white hover:bg-white/15 active:scale-95 transition-all cursor-pointer touch-manipulation"
      >
        <ArrowLeft className="h-4 w-4" />
      </button>
      <button
        type="button"
        onClick={handleTogglePlay}
        aria-label={isPlaying ? 'Pausar escena' : 'Reproducir escena'}
        className="flex h-10 w-10 sm:h-9 sm:w-9 items-center justify-center rounded-full border border-white/25 bg-black/75 backdrop-blur-md text-white hover:bg-white/15 active:scale-95 transition-all cursor-pointer touch-manipulation"
      >
        {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 fill-current" />}
      </button>
      <button
        type="button"
        onClick={handleReplay}
        title="Repetir entrada animada"
        aria-label="Repetir escena"
        className="flex h-10 w-10 sm:h-9 sm:w-9 items-center justify-center rounded-full border border-white/25 bg-black/75 backdrop-blur-md text-white hover:bg-white/15 active:scale-95 transition-all cursor-pointer touch-manipulation"
      >
        <RotateCcw className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        onClick={handleNext}
        aria-label="Siguiente espacio"
        className="flex h-10 w-10 sm:h-9 sm:w-9 items-center justify-center rounded-full border border-white/25 bg-black/75 backdrop-blur-md text-white hover:bg-white/15 active:scale-95 transition-all cursor-pointer touch-manipulation"
      >
        <ArrowRight className="h-4 w-4" />
      </button>

      {/* Botón Plano Vivo para Móvil / Tablet */}
      <button
        type="button"
        onClick={() => setIsMobileMapOpen(true)}
        className={`lg:hidden apple-aqua-bubble-studio flex h-10 sm:h-9 items-center gap-1.5 rounded-full px-3.5 text-[10px] font-mono font-bold uppercase tracking-wider text-white cursor-pointer touch-manipulation active:scale-95 ${
          compactLayout ? 'ml-auto' : 'ml-1'
        }`}
      >
        <MapIcon className="h-3.5 w-3.5 shrink-0" style={{ color: accentColor }} />
        <span>Plano Vivo</span>
      </button>

      {/* En desktop, botón rápido para volver a mostrar el minimapa si está oculto */}
      {desktopMapCollapsed && onOpenDesktopMap && (
        <button
          type="button"
          onClick={onOpenDesktopMap}
          className="hidden lg:flex apple-aqua-bubble-studio h-9 items-center gap-1.5 rounded-full px-3.5 text-[10px] font-mono font-bold uppercase tracking-wider text-white cursor-pointer active:scale-95 ml-1"
        >
          <MapIcon className="h-3.5 w-3.5 shrink-0" style={{ color: accentColor }} />
          <span>Plano (16)</span>
        </button>
      )}
    </div>
  );

  const renderContextualLinks = (scrollableMobile = false) => (
    <div
      className={
        scrollableMobile
          ? 'no-scrollbar flex items-center gap-2 overflow-x-auto pb-0.5 touch-pan-x'
          : 'flex flex-wrap items-center gap-2'
      }
    >
      {currentNode.links.map((link, idx) => {
        const isPrimary = idx === 0;
        return (
          <button
            key={`${currentNode.id}-${link.targetId}`}
            type="button"
            onClick={() => navigateToNode(link.targetId, 'hotspot')}
            className={`min-h-10 sm:min-h-9 rounded-full px-4 py-1.5 text-[10px] sm:text-[11px] font-mono font-bold uppercase tracking-[0.11em] flex items-center gap-1.5 transition-all cursor-pointer touch-manipulation active:scale-95 shadow-xl whitespace-nowrap shrink-0 ${
              isPrimary
                ? isClipEnded
                  ? 'apple-aqua-bubble-lime text-black sm:scale-[1.03]'
                  : 'apple-aqua-bubble-lime text-black'
                : 'apple-aqua-bubble text-white'
            }`}
          >
            {link.direction === 'back' && <ArrowLeft className="h-3.5 w-3.5 shrink-0" />}
            <span>{link.label}</span>
            {link.direction !== 'back' && <ArrowRight className="h-3.5 w-3.5 shrink-0" />}
          </button>
        );
      })}
    </div>
  );

  const renderMobileMapSheet = () => {
    const sheet = (
      <div className="fixed inset-0 z-[130] lg:hidden flex flex-col justify-end overscroll-none">
        <div
          className="absolute inset-0 bg-black/75 backdrop-blur-sm"
          onClick={() => setIsMobileMapOpen(false)}
        />
        <div
          style={{
            paddingBottom: 'max(1rem, calc(env(safe-area-inset-bottom, 0px) + 0.75rem))',
            paddingLeft: 'max(1rem, env(safe-area-inset-left, 0px))',
            paddingRight: 'max(1rem, env(safe-area-inset-right, 0px))',
          }}
          className="relative z-10 max-h-[88dvh] overflow-y-auto overscroll-contain touch-pan-y rounded-t-3xl border-t border-white/20 bg-[#0B0C10] p-4 shadow-2xl"
        >
          <div className="mx-auto mb-3 h-1 w-12 rounded-full bg-white/25" />
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <MapIcon className="h-4 w-4" style={{ color: accentColor }} />
              <span className="text-xs font-mono font-bold uppercase tracking-wider text-white">
                Plano Vivo · {projectName}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setIsMobileMapOpen(false)}
              aria-label="Cerrar plano interactivo"
              className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white active:scale-95 touch-manipulation"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <IbizaAnimatedMinimap
            currentNode={currentNode}
            minimapFloor={minimapFloor}
            onSelectFloor={setMinimapFloor}
            onSelectNode={(id) => {
              navigateToNode(id, 'mobile_minimap');
              setIsMobileMapOpen(false);
            }}
            accentColor={accentColor}
            compact
          />
        </div>
      </div>
    );

    if (typeof document !== 'undefined') {
      return createPortal(sheet, document.body);
    }
    return sheet;
  };

  const renderEmbeddedWorkspace = () => (
    <div
      className="overflow-hidden rounded-2xl border bg-[#0B0B0E] sm:rounded-[24px] shadow-[0_24px_80px_rgba(0,0,0,0.65)]"
      style={{ borderColor: `${accentColor}38` }}
    >
      {/* Barra Superior de Controles */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#08090D]/95 p-2.5 sm:px-6 sm:py-4">
        <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar touch-pan-x max-w-full">
          {ZONE_TABS.map((tab) => {
            const active = zoneFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setZoneFilter(tab.id)}
                className={`min-h-10 sm:min-h-9 rounded-full px-3 sm:px-3.5 py-1.5 text-[10px] sm:text-[11px] font-mono uppercase tracking-[0.11em] sm:tracking-[0.13em] transition-all cursor-pointer touch-manipulation active:scale-95 whitespace-nowrap shrink-0 ${
                  active
                    ? 'apple-aqua-bubble-lime font-bold text-black'
                    : 'apple-aqua-bubble font-semibold text-white/80 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 shrink-0 ml-auto">
          <button
            type="button"
            onClick={handleToggleGuided}
            style={isAutoGuided ? { borderColor: accentColor, color: accentColor } : undefined}
            className="apple-aqua-bubble-studio flex min-h-10 sm:min-h-9 items-center gap-1.5 sm:gap-2 rounded-full px-3 sm:px-3.5 py-1.5 text-[10px] sm:text-[11px] font-mono font-bold uppercase tracking-[0.11em] sm:tracking-[0.13em] text-white transition-all cursor-pointer touch-manipulation active:scale-95"
          >
            {isAutoGuided ? (
              <>
                <Pause className="h-3.5 w-3.5 fill-current" style={{ color: accentColor }} />
                <span>Pausar guiado</span>
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5 fill-current" style={{ color: accentColor }} />
                <span>Recorrido guiado</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={openFullscreenExperience}
            aria-label="Abrir recorrido en pantalla completa"
            className="apple-aqua-bubble-lime flex min-h-10 sm:min-h-9 items-center gap-1.5 rounded-full px-3.5 sm:px-4 py-1.5 text-[10px] sm:text-[11px] font-mono font-black uppercase tracking-[0.11em] text-black cursor-pointer touch-manipulation active:scale-95 shadow-lg"
          >
            <Maximize2 className="h-3.5 w-3.5 shrink-0" />
            <span>Pantalla completa</span>
          </button>
        </div>
      </div>

      {/* Área Principal: Visor Cinematográfico + Minimapa Interactivo Vivo (ISO-PLANTA.mp4) */}
      <div
        className={`grid grid-cols-1 ${
          isDesktopMapVisible ? 'lg:grid-cols-[1fr_350px] xl:grid-cols-[1fr_370px]' : ''
        }`}
      >
        <div className="relative bg-black flex flex-col justify-between overflow-hidden sm:min-h-[430px] lg:min-h-[500px]">
          <div className="relative w-full flex items-center justify-center bg-black aspect-video sm:flex-1 sm:aspect-auto">
            {renderDoubleBufferedVideos('object-cover', handleTogglePlay)}

            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 z-10 h-20 sm:h-24 bg-gradient-to-b from-black/75 via-black/30 to-transparent"
            />
            <div
              aria-hidden="true"
              className="hidden sm:block pointer-events-none absolute inset-x-0 bottom-0 z-10 h-32 bg-gradient-to-t from-black/90 via-black/45 to-transparent"
            />

            <div className="absolute top-2.5 left-2.5 right-2.5 sm:top-5 sm:left-5 sm:right-5 z-20 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
              <div className="apple-aqua-bubble-studio pointer-events-auto inline-flex items-center gap-2 rounded-full px-3 py-1 sm:px-3.5 sm:py-1.5 text-[10px] sm:text-[11px] font-mono font-bold uppercase tracking-[0.12em] sm:tracking-[0.14em] text-white shadow-xl max-w-[78%]">
                <span
                  className={`h-2 w-2 rounded-full shrink-0 ${isPlaying ? 'animate-pulse' : ''}`}
                  style={{ backgroundColor: accentColor }}
                />
                <span className="truncate">
                  {currentNode.code} · {currentNode.title}
                </span>
              </div>

              <div className="flex items-center gap-2">
                {renderFlightStatusBadge()}
                {!isInActiveFlight && (
                  <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-black/75 px-3 py-1 text-[10px] font-mono uppercase tracking-wider text-white/80">
                    <Compass className="w-3 h-3" style={{ color: accentColor }} />
                    {isClipEnded && !isAutoGuided ? 'Vista en pausa · Elige destino' : currentNode.cota}
                  </span>
                )}
              </div>
            </div>

            {!isPlaying && !isClipEnded && (
              <button
                type="button"
                onClick={handleTogglePlay}
                aria-label="Iniciar reproducción de escena"
                className="sm:hidden absolute z-20 flex items-center gap-2 rounded-full border border-white/25 bg-black/75 backdrop-blur-md px-4 py-2.5 text-[11px] font-mono font-bold uppercase tracking-wider text-white shadow-2xl active:scale-95 touch-manipulation"
              >
                <Play className="h-4 w-4 fill-current" style={{ color: accentColor }} />
                <span>Reproducir escena</span>
              </button>
            )}

            <div className="hidden sm:flex absolute inset-x-5 bottom-5 z-20 flex-row items-end justify-between gap-2.5 pointer-events-none">
              <div className="pointer-events-auto">
                {renderTransportControls(false, !isDesktopMapVisible, () => setIsDesktopMapVisible(true))}
              </div>
              <div className="pointer-events-auto">{renderContextualLinks(false)}</div>
            </div>

            <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-1 bg-white/15">
              <div
                ref={progressFillRef}
                className="h-full transition-[width] duration-75"
                style={{ width: '0%', backgroundColor: accentColor }}
              />
            </div>
          </div>

          {/* Deck de Controles Móvil (< sm) */}
          <div className="sm:hidden flex flex-col gap-2 border-t border-white/10 bg-[#090A0E] px-3 py-2.5 shrink-0">
            {renderTransportControls(true)}
            {renderContextualLinks(true)}
          </div>
        </div>

        {/* Columna Derecha Desktop */}
        {isDesktopMapVisible && (
          <aside className="hidden lg:flex flex-col justify-between border-l border-white/10 bg-[#08090D] p-4">
            <div>
              <div className="mb-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <MapIcon className="h-4 w-4" style={{ color: accentColor }} />
                  <span className="text-[11px] font-mono font-bold uppercase tracking-[0.16em] text-white">
                    Plano Vivo Interactivo
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setIsDesktopMapVisible(false)}
                  className="text-[9px] font-mono uppercase tracking-wider text-white/50 hover:text-white cursor-pointer"
                >
                  Ocultar
                </button>
              </div>

              <IbizaAnimatedMinimap
                currentNode={currentNode}
                minimapFloor={minimapFloor}
                onSelectFloor={setMinimapFloor}
                onSelectNode={(id) => navigateToNode(id, 'minimap')}
                accentColor={accentColor}
              />
            </div>

            <div className="mt-3 rounded-xl border border-white/10 bg-white/[0.03] p-3">
              <span
                className="block text-[9px] font-mono font-bold uppercase tracking-[0.16em]"
                style={{ color: accentColor }}
              >
                {currentNode.floorLabel}
              </span>
              <p className="mt-1 text-xs font-semibold text-white">{currentNode.subtitle}</p>
              <p className="mt-1 text-[11px] leading-relaxed text-white/60">
                {currentNode.description}
              </p>
            </div>
          </aside>
        )}
      </div>

      {/* Selector Horizontal de Espacios (00 a 15) */}
      <div className="border-t border-white/10 bg-[#08090D]/95 p-2.5 sm:px-6 sm:py-4">
        <div
          ref={chipsContainerRef}
          role="group"
          aria-label="Seleccionar espacio del recorrido"
          className="no-scrollbar flex items-center gap-1.5 sm:gap-2 overflow-x-auto pb-0.5 touch-pan-x"
        >
          {filteredNodes.map((node) => {
            const isActive = node.id === currentNode.id;
            return (
              <button
                key={node.id}
                type="button"
                data-node-id={node.id}
                aria-pressed={isActive}
                onClick={() => navigateToNode(node.id, 'strip')}
                className={`flex min-h-10 items-center justify-center gap-1.5 sm:gap-2 rounded-full px-3.5 sm:px-4 py-2 text-[10px] sm:text-[11px] font-mono uppercase tracking-[0.11em] sm:tracking-[0.12em] transition-all cursor-pointer touch-manipulation active:scale-95 whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'apple-aqua-bubble-lime font-bold text-black'
                    : 'apple-aqua-bubble font-semibold text-white/80 hover:text-white'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={isActive ? 'opacity-75' : ''}
                  style={!isActive ? { color: accentColor } : undefined}
                >
                  {node.code}
                </span>
                <span>{node.shortTitle}</span>
              </button>
            );
          })}
        </div>

        <div className="mt-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 border-t border-white/10 pt-2.5 lg:hidden">
          <div className="min-w-0">
            <span className="text-xs font-semibold text-white block">
              {currentNode.code} · {currentNode.title}{' '}
              <span className="font-mono text-[11px]" style={{ color: accentColor }}>
                · {currentNode.floorLabel}
              </span>
            </span>
            <p className="text-[11px] text-white/60 mt-0.5 leading-relaxed">
              {currentNode.description}
            </p>
          </div>
        </div>
      </div>

      {/* Bottom Sheet Móvil en vista embebida */}
      {isMobileMapOpen && renderMobileMapSheet()}
    </div>
  );

  const fullscreenObjectFitClass =
    fullscreenFit === 'cover'
      ? 'object-cover'
      : fullscreenFit === 'contain'
      ? 'object-contain'
      : 'object-contain landscape:object-cover lg:object-cover';

  const renderEdgeToEdgeFullscreen = () => (
    <div
      ref={fullscreenContainerRef}
      role="dialog"
      aria-modal="true"
      aria-label={`Recorrido 360° vivo en pantalla completa · ${projectName}`}
      className="tour-viewport fixed inset-0 z-[110] w-screen bg-black overflow-hidden overscroll-none select-none"
    >
      {/* Lienzo 100% Edge-to-Edge con doble buffer */}
      {renderDoubleBufferedVideos(fullscreenObjectFitClass, () => {
        if (isHudHidden) {
          setIsHudHidden(false);
        } else {
          handleTogglePlay();
        }
      })}

      {/* Viñetas sutiles superior e inferior para legibilidad de los controles flotantes */}
      {!isHudHidden && (
        <>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-black/75 via-black/30 to-transparent z-10"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-44 bg-gradient-to-t from-black/90 via-black/45 to-transparent z-10"
          />
        </>
      )}

      {/* Botón central táctil si iPhone/Android pausa el autoplay */}
      {!isPlaying && !isClipEnded && (
        <button
          type="button"
          onClick={handleTogglePlay}
          aria-label="Iniciar reproducción de escena"
          className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-30 flex items-center gap-2 rounded-full border border-white/30 bg-black/75 backdrop-blur-xl px-5 py-3 text-xs font-mono font-bold uppercase tracking-wider text-white shadow-2xl active:scale-95 touch-manipulation cursor-pointer"
        >
          <Play className="h-4 w-4 fill-current" style={{ color: accentColor }} />
          <span>Reproducir escena</span>
        </button>
      )}

      {/* Botón mínimo para restaurar HUD cuando está oculto */}
      {isHudHidden ? (
        <button
          type="button"
          onClick={() => setIsHudHidden(false)}
          style={{
            top: 'max(0.75rem, env(safe-area-inset-top, 0px))',
            right: 'max(0.75rem, env(safe-area-inset-right, 0px))',
          }}
          className="apple-aqua-bubble-studio fixed z-30 flex min-h-10 items-center gap-1.5 rounded-full px-3.5 py-2 text-[10px] font-mono font-bold uppercase tracking-wider text-white shadow-2xl cursor-pointer touch-manipulation active:scale-95"
        >
          <Eye className="h-3.5 w-3.5" style={{ color: accentColor }} />
          <span>Mostrar controles</span>
        </button>
      ) : (
        <div
          style={{
            paddingTop: 'max(0.75rem, calc(env(safe-area-inset-top, 0px) + 0.25rem))',
            paddingBottom: 'max(0.75rem, calc(env(safe-area-inset-bottom, 0px) + 0.25rem))',
            paddingLeft: 'max(0.75rem, calc(env(safe-area-inset-left, 0px) + 0.25rem))',
            paddingRight: 'max(0.75rem, calc(env(safe-area-inset-right, 0px) + 0.25rem))',
          }}
          className="absolute inset-0 z-20 flex flex-col justify-between pointer-events-none"
        >
          {/* 1. HEADER FLOTANTE TRANSPARENTE */}
          <header className="flex flex-wrap items-start justify-between gap-2 pointer-events-none">
            <div className="flex flex-wrap items-center gap-2 min-w-0 pointer-events-auto">
              <button
                type="button"
                onClick={closeFullscreenExperience}
                className="flex min-h-10 items-center gap-1.5 rounded-full border border-white/20 bg-black/75 backdrop-blur-xl px-3.5 py-1.5 text-[11px] font-mono font-bold uppercase tracking-wider text-white hover:bg-black/90 active:scale-95 transition-all shadow-xl shrink-0 cursor-pointer touch-manipulation"
              >
                <ArrowLeft className="h-3.5 w-3.5 shrink-0" style={{ color: accentColor }} />
                <span>Salir</span>
              </button>

              <div className="min-w-0 rounded-full border border-white/20 bg-black/70 backdrop-blur-xl px-3.5 py-1.5 shadow-xl">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className={`h-2 w-2 rounded-full shrink-0 ${isPlaying ? 'animate-pulse' : ''}`}
                    style={{ backgroundColor: accentColor }}
                  />
                  <span className="truncate text-[11px] sm:text-xs font-mono font-bold uppercase tracking-wider text-white">
                    {currentNode.code} · {currentNode.title}
                  </span>
                  <span className="hidden md:inline text-[10px] font-mono text-white/55 shrink-0">
                    · {currentNode.floorLabel}
                  </span>
                </div>
              </div>

              {renderFlightStatusBadge()}
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 pointer-events-auto ml-auto">
              <button
                type="button"
                onClick={handleToggleGuided}
                style={isAutoGuided ? { borderColor: accentColor, color: accentColor } : undefined}
                className="apple-aqua-bubble-studio flex min-h-10 items-center gap-1.5 rounded-full px-3 sm:px-3.5 py-1.5 text-[10px] sm:text-[11px] font-mono font-bold uppercase tracking-wider text-white transition-all cursor-pointer touch-manipulation active:scale-95"
              >
                {isAutoGuided ? (
                  <>
                    <Pause className="h-3.5 w-3.5 fill-current" style={{ color: accentColor }} />
                    <span className="hidden sm:inline">Pausar guiado</span>
                    <span className="sm:hidden">Guiado</span>
                  </>
                ) : (
                  <>
                    <Play className="h-3.5 w-3.5 fill-current" style={{ color: accentColor }} />
                    <span className="hidden sm:inline">Recorrido guiado</span>
                    <span className="sm:hidden">Guiado</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() =>
                  setFullscreenFit((prev) =>
                    prev === 'auto' ? 'contain' : prev === 'contain' ? 'cover' : 'auto'
                  )
                }
                title="Cambiar ajuste de encuadre (Auto / Completo / Llenar)"
                className="hidden sm:flex apple-aqua-bubble-studio min-h-10 items-center gap-1.5 rounded-full px-3 py-1.5 text-[10px] font-mono font-bold uppercase tracking-wider text-white/85 cursor-pointer active:scale-95"
              >
                <span>
                  {fullscreenFit === 'contain' ? 'Completo' : fullscreenFit === 'cover' ? 'Llenar' : 'Encuadre'}
                </span>
              </button>

              {!isNativeFullscreen && (
                <button
                  type="button"
                  onClick={enterNativeFullscreen}
                  title="Expandir pantalla completa nativa"
                  aria-label="Expandir pantalla completa nativa"
                  className="hidden sm:flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-black/75 backdrop-blur-xl text-white hover:bg-white/15 cursor-pointer active:scale-95"
                >
                  <Maximize2 className="h-4 w-4" style={{ color: accentColor }} />
                </button>
              )}

              <button
                type="button"
                onClick={() => setIsHudHidden(true)}
                title="Ocultar controles para vista limpia"
                aria-label="Ocultar controles"
                className="flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-black/75 backdrop-blur-xl text-white/85 hover:text-white hover:bg-white/15 cursor-pointer touch-manipulation active:scale-95"
              >
                <EyeOff className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={closeFullscreenExperience}
                aria-label="Cerrar pantalla completa"
                className="flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-black/75 backdrop-blur-xl text-white hover:bg-white/15 cursor-pointer touch-manipulation active:scale-95"
              >
                <Minimize2 className="h-4 w-4" />
              </button>
            </div>
          </header>

          {/* 2. DOCK INFERIOR FLOTANTE + PLANO VIVO DE ESQUINA (DESKTOP) */}
          <footer className="flex flex-col gap-2 pointer-events-none">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3">
              {isFullscreenMapOpen && (
                <div className="hidden lg:flex w-[300px] xl:w-[325px] flex-col gap-2.5 rounded-2xl border border-white/20 bg-black/80 backdrop-blur-2xl p-3.5 shadow-2xl pointer-events-auto">
                  <div className="flex items-center justify-between px-0.5">
                    <div className="flex items-center gap-1.5">
                      <MapIcon className="h-3.5 w-3.5" style={{ color: accentColor }} />
                      <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-white">
                        Plano Vivo · {projectName}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsFullscreenMapOpen(false)}
                      className="flex items-center gap-1 rounded-lg bg-white/10 hover:bg-white/20 px-2 py-1 text-[10px] font-mono text-white/80 cursor-pointer"
                    >
                      <span>Ocultar</span>
                      <ChevronDown className="h-3 w-3" />
                    </button>
                  </div>

                  <IbizaAnimatedMinimap
                    currentNode={currentNode}
                    minimapFloor={minimapFloor}
                    onSelectFloor={setMinimapFloor}
                    onSelectNode={(id) => navigateToNode(id, 'fs_minimap')}
                    accentColor={accentColor}
                    compact
                  />
                </div>
              )}

              {/* Controles de reproducción + Accesos contextuales flotantes */}
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 flex-1 min-w-0 pointer-events-none">
                <div className="pointer-events-auto">
                  {renderTransportControls(true, !isFullscreenMapOpen, () => setIsFullscreenMapOpen(true))}
                </div>
                <div className="pointer-events-auto max-w-full">{renderContextualLinks(true)}</div>
              </div>
            </div>

            {/* Franja inferior flotante: Filtro compacto + Pills de espacios */}
            <div className="flex items-center gap-2 rounded-2xl border border-white/15 bg-black/75 backdrop-blur-xl px-2.5 py-1.5 shadow-2xl pointer-events-auto">
              <div className="hidden md:flex items-center gap-1 pr-2 border-r border-white/15 shrink-0">
                {ZONE_TABS.map((tab) => {
                  const active = zoneFilter === tab.id;
                  return (
                    <button
                      key={`fs-zone-${tab.id}`}
                      type="button"
                      onClick={() => setZoneFilter(tab.id)}
                      className={`min-h-8 rounded-full px-2.5 py-1 text-[10px] font-mono uppercase tracking-wider transition-all cursor-pointer whitespace-nowrap ${
                        active
                          ? 'apple-aqua-bubble-lime font-bold text-black'
                          : 'text-white/70 hover:text-white'
                      }`}
                    >
                      {tab.id === 'all' ? 'Todos' : tab.label}
                    </button>
                  );
                })}
              </div>

              <div
                ref={chipsContainerRef}
                role="group"
                aria-label="Seleccionar espacio del recorrido"
                className="no-scrollbar flex items-center gap-1.5 overflow-x-auto touch-pan-x flex-1"
              >
                {filteredNodes.map((node) => {
                  const isActive = node.id === currentNode.id;
                  return (
                    <button
                      key={`fs-chip-${node.id}`}
                      type="button"
                      data-node-id={node.id}
                      aria-pressed={isActive}
                      onClick={() => navigateToNode(node.id, 'fs_strip')}
                      className={`flex min-h-9 items-center justify-center gap-1.5 rounded-full px-3 py-1 text-[10px] font-mono uppercase tracking-wider transition-all cursor-pointer touch-manipulation active:scale-95 whitespace-nowrap shrink-0 ${
                        isActive
                          ? 'apple-aqua-bubble-lime font-bold text-black'
                          : 'bg-white/[0.06] border border-white/15 font-semibold text-white/85 hover:text-white'
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className={isActive ? 'opacity-75' : ''}
                        style={!isActive ? { color: accentColor } : undefined}
                      >
                        {node.code}
                      </span>
                      <span>{node.shortTitle}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </footer>
        </div>
      )}

      {/* Barra de progreso fina en el borde inferior absoluto */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-30 h-1 bg-white/15">
        <div
          ref={progressFillRef}
          className="h-full transition-[width] duration-75"
          style={{ width: '0%', backgroundColor: accentColor }}
        />
      </div>

      {/* Bottom Sheet Móvil dentro de la capa fullscreen */}
      {isMobileMapOpen && renderMobileMapSheet()}
    </div>
  );

  return (
    <>
      {!onlyModal && (
        <section
          id="recorrido-360"
          ref={sectionRef}
          aria-labelledby="ibiza-tour-360-title"
          className="relative z-10 mx-auto w-full max-w-7xl scroll-mt-24 px-3 py-10 sm:px-8 sm:py-20"
          style={{ fontFamily: "'Inter', sans-serif" }}
        >
          <div className="mb-5 flex flex-col justify-between gap-3 sm:mb-9 sm:flex-row sm:items-end px-1 sm:px-0">
            <div>
              <p
                className="mb-2 sm:mb-3 flex items-center gap-2.5 sm:gap-3 text-[10px] font-medium uppercase tracking-[0.22em] sm:tracking-[0.24em]"
                style={{ color: accentColor }}
              >
                <span aria-hidden="true" className="h-px w-6 sm:w-8" style={{ backgroundColor: accentColor }} />
                <span>Recorrido cinematográfico interactivo · 16 escenas</span>
              </p>
              <h2
                id="ibiza-tour-360-title"
                className="text-2xl font-medium tracking-[-0.04em] text-white sm:text-5xl"
              >
                Recorrido <span style={{ color: accentColor }}>360° Vivo.</span>
              </h2>
            </div>
            <p className="max-w-md text-xs sm:text-sm leading-relaxed text-white/60 sm:text-right">
              Navega espacio por espacio en <strong className="text-white/90">ida y reversa</strong>, abre el <strong className="text-white/90">Plano Vivo</strong> o explora en <strong className="text-white/90">Pantalla completa</strong>.
            </p>
          </div>

          {!isFullscreen && renderEmbeddedWorkspace()}

          <div className="mt-3 flex items-center justify-end gap-2 text-[10px] font-mono text-white/45 px-1">
            <Sparkles className="h-3.5 w-3.5" style={{ color: accentColor }} />
            <span>{projectName} · 16 espacios conectados con vuelo bidireccional + minimapa isométrico animado</span>
          </div>
        </section>
      )}

      {isFullscreen &&
        createPortal(
          <>
            <ImmersiveViewportLock />
            {renderEdgeToEdgeFullscreen()}
          </>,
          document.body
        )}
    </>
  );
};
