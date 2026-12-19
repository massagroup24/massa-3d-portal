import { useRef, useMemo, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Points, PointMaterial } from '@react-three/drei';
import * as THREE from 'three';
import {
  Compass,
  MousePointerClick,
  Clock,
  ArrowRight,
  Eye,
  ArrowLeft,
  Share2,
  Check,
  Layers,
} from 'lucide-react';

function ParticleBackground({ color = '#a3e635' }: { color?: string }) {
  const ref = useRef<THREE.Points>(null);

  const isMobile = typeof window !== 'undefined' && window.innerWidth < 768;
  const particlesCount = isMobile ? 900 : 2200;
  const positions = useMemo(() => {
    const pos = new Float32Array(particlesCount * 3);
    for (let i = 0; i < particlesCount * 3; i++) {
      pos[i] = (Math.random() - 0.5) * 15;
    }
    return pos;
  }, [particlesCount]);

  useFrame((_, delta) => {
    if (ref.current) {
      ref.current.rotation.x -= delta * 0.04;
      ref.current.rotation.y -= delta * 0.06;
    }
  });

  return (
    <Points ref={ref} positions={positions} stride={3} frustumCulled={false}>
      <PointMaterial
        transparent
        color={color}
        size={0.018}
        sizeAttenuation={true}
        depthWrite={false}
        opacity={0.5}
      />
    </Points>
  );
}

interface WelcomeScreenProps {
  projectName: string;
  onStart: () => void;
  onBack?: () => void;
  unbranded?: boolean;
  accentColor?: string;
  coverImage?: string;
  shareUrl?: string;
  sceneCount?: number;
  floorCount?: number;
}

export function WelcomeScreen({
  projectName,
  onStart,
  onBack,
  unbranded = false,
  accentColor,
  coverImage,
  shareUrl,
  sceneCount,
  floorCount,
}: WelcomeScreenProps) {
  const [copiedShare, setCopiedShare] = useState(false);

  const copyToClipboardSafe = async (text: string) => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch {}
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch {
      return false;
    }
  };

  const handleShare = async () => {
    if (!shareUrl) return;
    const isTouch = typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0;
    if (isTouch && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: `${projectName} · Recorrido 360°`,
          url: shareUrl,
        });
        return;
      } catch (err: any) {
        if (err?.name === 'AbortError') return;
      }
    }
    if (await copyToClipboardSafe(shareUrl)) {
      setCopiedShare(true);
      window.setTimeout(() => setCopiedShare(false), 2500);
    }
  };

  // Diseño editorial neutro sin membretes ni colores corporativos (ej. HACIENDA B3)
  if (unbranded) {
    const tone = accentColor || '#E4E4E7';
    return (
      <div
        style={{
          paddingTop: 'max(0.875rem, calc(env(safe-area-inset-top, 0px) + 0.5rem))',
          paddingBottom: 'max(1rem, calc(env(safe-area-inset-bottom, 0px) + 0.75rem))',
          paddingLeft: 'max(1rem, calc(env(safe-area-inset-left, 0px) + 0.75rem))',
          paddingRight: 'max(1rem, calc(env(safe-area-inset-right, 0px) + 0.75rem))',
        }}
        className="w-full h-[100dvh] min-h-[100dvh] fixed inset-0 z-50 bg-[#08090C] flex flex-col justify-between overflow-y-auto overscroll-contain sm:p-8 select-none"
      >
        {coverImage && (
          <div className="fixed inset-0 z-0 pointer-events-none overflow-hidden">
            <img
              src={encodeURI(coverImage)}
              alt=""
              className="w-full h-full object-cover opacity-30 scale-105 blur-[2px]"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-[#07080B]/75 via-[#08090C]/86 to-[#07080B]/96" />
          </div>
        )}

        <div className="fixed inset-0 z-0 pointer-events-none">
          <Canvas dpr={[1, 1.5]} camera={{ position: [0, 0, 1] }}>
            <ParticleBackground color={tone} />
          </Canvas>
        </div>

        {/* Barra superior minimalista respetando safe-area en iPhone / Android */}
        <div className="relative z-40 flex items-center justify-between gap-2 w-full max-w-5xl mx-auto shrink-0">
          <div>
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                className="min-h-11 bg-black/75 hover:bg-black border border-white/20 text-white/90 hover:text-white px-4 py-2 rounded-full text-xs font-medium tracking-wider uppercase transition-all flex items-center gap-2 backdrop-blur-xl shadow-2xl cursor-pointer touch-manipulation active:scale-95"
              >
                <ArrowLeft className="w-4 h-4 shrink-0" />
                <span>Volver</span>
              </button>
            )}
          </div>

          {shareUrl && (
            <button
              type="button"
              onClick={handleShare}
              className="min-h-11 bg-white/[0.08] hover:bg-white/[0.15] border border-white/25 text-white px-4 py-2 rounded-full text-xs font-semibold tracking-wider uppercase transition-all flex items-center gap-2 backdrop-blur-xl shadow-2xl cursor-pointer touch-manipulation active:scale-95"
              style={
                copiedShare
                  ? { backgroundColor: tone, borderColor: tone, color: '#09090B' }
                  : undefined
              }
            >
              {copiedShare ? (
                <>
                  <Check className="w-3.5 h-3.5 shrink-0" />
                  <span>¡Enlace copiado!</span>
                </>
              ) : (
                <>
                  <Share2 className="w-3.5 h-3.5 shrink-0" />
                  <span>Compartir Link</span>
                </>
              )}
            </button>
          )}
        </div>

        <div className="relative z-10 flex flex-col items-center gap-4 sm:gap-7 text-center max-w-2xl w-full mx-auto my-auto py-4 sm:py-10">
          <div className="inline-flex items-center gap-2 bg-white/[0.06] border border-white/20 px-3.5 py-1.5 rounded-full backdrop-blur-md">
            <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
            <span className="text-white/85 text-[10px] sm:text-[11px] font-mono tracking-[0.22em] uppercase font-semibold">
              Recorrido Arquitectónico 360°
            </span>
          </div>

          <div className="space-y-2.5 sm:space-y-3">
            <h1 className="text-3xl min-[390px]:text-4xl sm:text-6xl font-black text-white tracking-[-0.03em] leading-none uppercase drop-shadow-2xl">
              {projectName}
            </h1>
            <p className="text-white/65 text-xs sm:text-base max-w-md sm:max-w-lg mx-auto font-light leading-relaxed px-1">
              Explora cada ambiente de forma interactiva en 360° a través de sus niveles y espacios conectados.
            </p>
            {(sceneCount || floorCount) && (
              <div className="pt-0.5 flex flex-wrap items-center justify-center gap-2 text-[10px] sm:text-[11px] font-mono uppercase tracking-widest text-white/75">
                {sceneCount ? (
                  <span className="px-3 py-1 rounded-full bg-white/[0.05] border border-white/15">
                    {sceneCount} Escenas 360°
                  </span>
                ) : null}
                {floorCount ? (
                  <span className="px-3 py-1 rounded-full bg-white/[0.05] border border-white/15 inline-flex items-center gap-1.5">
                    <Layers className="w-3 h-3 text-white/70" />
                    {floorCount} Plantas Interactivas
                  </span>
                ) : null}
              </div>
            )}
          </div>

          <div className="w-full bg-white/[0.04] border border-white/12 rounded-2xl sm:rounded-3xl p-4 sm:p-6 backdrop-blur-2xl shadow-2xl grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-5 text-left">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl bg-white/[0.08] border border-white/15 flex items-center justify-center text-white shrink-0 mt-0.5">
                <Compass className="w-4 h-4 sm:w-5 sm:h-5" />
              </div>
              <div>
                <h3 className="text-white font-semibold text-xs sm:text-sm mb-0.5 sm:mb-1">Giro 360° & Zoom</h3>
                <p className="text-white/60 text-[11px] sm:text-xs leading-relaxed">
                  Desliza con el dedo para girar en cualquier dirección o pellizca con dos dedos para acercar detalles.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl bg-white/[0.08] border border-white/15 flex items-center justify-center text-white shrink-0 mt-0.5">
                <MousePointerClick className="w-4 h-4 sm:w-5 sm:h-5" />
              </div>
              <div>
                <h3 className="text-white font-semibold text-xs sm:text-sm mb-0.5 sm:mb-1">Puntos & Plantas</h3>
                <p className="text-white/60 text-[11px] sm:text-xs leading-relaxed">
                  Toca los indicadores sobre la escena o abre el plano interactivo por pisos para cambiar de ambiente.
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 sm:gap-3.5 mt-1 w-full">
            <button
              type="button"
              onClick={onStart}
              className="w-full sm:w-auto min-h-12 px-8 py-3.5 sm:py-4 bg-[#F4F4F5] hover:bg-white text-[#09090B] text-sm sm:text-base font-bold uppercase tracking-wider rounded-full hover:scale-[1.03] active:scale-95 transition-all shadow-[0_12px_36px_rgba(255,255,255,0.18)] flex items-center justify-center gap-3 group cursor-pointer touch-manipulation"
            >
              <span>Iniciar Recorrido 360°</span>
              <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
            </button>

            {shareUrl && (
              <button
                type="button"
                onClick={handleShare}
                className="hidden sm:flex w-full sm:w-auto min-h-12 px-6 py-4 bg-white/[0.06] hover:bg-white/[0.12] text-white text-xs sm:text-sm font-semibold uppercase tracking-wider rounded-full border border-white/20 transition-all items-center justify-center gap-2 cursor-pointer active:scale-95 touch-manipulation"
              >
                {copiedShare ? (
                  <>
                    <Check className="w-4 h-4" />
                    <span>¡Enlace Directo Copiado!</span>
                  </>
                ) : (
                  <>
                    <Share2 className="w-4 h-4 text-white/80" />
                    <span>Compartir Recorrido</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>

        <div className="h-1 shrink-0" />
      </div>
    );
  }

  return (
    <div className="w-full h-full min-h-screen fixed inset-0 z-50 bg-[#050508] flex flex-col items-center justify-center overflow-y-auto p-4 sm:p-6 select-none pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
      {/* Botón superior Volver al Portal */}
      {onBack && (
        <button
          onClick={onBack}
          className="fixed top-4 left-4 sm:top-6 sm:left-6 z-40 bg-black/80 hover:bg-black border border-white/20 text-white hover:text-lime-400 px-4 py-2.5 sm:px-5 sm:py-3 rounded-2xl text-xs sm:text-sm font-bold uppercase tracking-wider transition-all flex items-center gap-2 backdrop-blur-xl shadow-2xl group hover:border-lime-400/60"
          title="Regresar al Portal Principal"
        >
          <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform text-lime-400 shrink-0" />
          <span>Volver al Menú</span>
        </button>
      )}

      <div className="absolute inset-0 z-0 pointer-events-none">
        <Canvas camera={{ position: [0, 0, 1] }}>
          <ParticleBackground color={accentColor || '#a3e635'} />
        </Canvas>
      </div>
      
      <div className="relative z-10 flex flex-col items-center gap-6 sm:gap-7 text-center max-w-3xl mx-auto my-auto py-12 sm:py-16 animate-in fade-in zoom-in-95 duration-500">
        {/* Badge superior */}
        <div className="inline-flex items-center gap-2 bg-lime-500/10 border border-lime-500/30 px-4 py-1.5 rounded-full backdrop-blur-md shadow-[0_0_20px_rgba(163,230,53,0.15)]">
          <Eye className="w-4 h-4 text-lime-400 animate-pulse" />
          <span className="text-lime-400 text-xs tracking-[0.2em] uppercase font-semibold">
            Bienvenido al Recorrido 360°
          </span>
        </div>

        {/* Título del proyecto */}
        <div className="space-y-2">
          <h1 className="text-4xl sm:text-6xl font-extrabold text-white tracking-tight leading-tight drop-shadow-2xl">
            {projectName}
          </h1>
          <p className="text-white/60 text-sm sm:text-base max-w-xl mx-auto font-light">
            Prepárate para explorar cada espacio de manera interactiva y totalmente inmersiva.
          </p>
        </div>

        {/* Tarjeta de Instrucciones de Navegación */}
        <div className="w-full bg-white/5 border border-white/10 rounded-2xl p-5 sm:p-6 backdrop-blur-xl shadow-2xl flex flex-col sm:flex-row gap-6 text-left">
          <div className="flex-1 flex items-start gap-4">
            <div className="w-10 h-10 rounded-xl bg-lime-500/20 border border-lime-500/30 flex items-center justify-center text-lime-400 flex-shrink-0 mt-0.5 shadow-lg">
              <Compass className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-white font-semibold text-sm sm:text-base mb-1">Explora a tu ritmo</h3>
              <p className="text-white/60 text-xs sm:text-sm leading-relaxed">
                Haz clic y arrastra en cualquier dirección con tu ratón (o desliza el dedo en tu pantalla) para girar y mirar en 360°.
              </p>
            </div>
          </div>

          <div className="w-px bg-white/10 hidden sm:block" />

          <div className="flex-1 flex items-start gap-4">
            <div className="w-10 h-10 rounded-xl bg-lime-500/20 border border-lime-500/30 flex items-center justify-center text-lime-400 flex-shrink-0 mt-0.5 shadow-lg">
              <MousePointerClick className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-white font-semibold text-sm sm:text-base mb-1">Puntos de Navegación</h3>
              <p className="text-white/60 text-xs sm:text-sm leading-relaxed">
                Pulsa sobre los círculos parpadeantes (<span className="text-white font-medium">hotspots</span>) o utiliza el plano inferior para moverte entre habitaciones.
              </p>
            </div>
          </div>
        </div>

        {/* Mensaje de paciencia / aviso de carga */}
        <div className="w-full bg-amber-500/10 border border-amber-500/30 rounded-2xl p-4 sm:p-5 backdrop-blur-md text-left flex items-start gap-4 shadow-lg">
          <div className="w-9 h-9 rounded-lg bg-amber-500/20 flex items-center justify-center text-amber-400 flex-shrink-0 mt-0.5 animate-pulse">
            <Clock className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <h4 className="text-amber-300 font-semibold text-xs sm:text-sm tracking-wide uppercase flex items-center gap-2">
              Aviso Importante de Carga
            </h4>
            <p className="text-white/80 text-xs sm:text-sm leading-relaxed">
              Por favor, <span className="text-amber-300 font-semibold">ten un poco de paciencia si el sistema tarda unos segundos en cargar las imágenes</span>. 
              No cierres el programa ni la ventana; es <span className="underline decoration-amber-500/50">completamente normal</span> que tome un breve momento descargar y procesar la alta resolución en 360° de todo el proyecto.
            </p>
          </div>
        </div>
        
        {/* Botones de Acción */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-4 mt-3 w-full">
          <button 
            onClick={onStart}
            className="px-10 py-4 bg-lime-500 text-black text-base sm:text-lg font-bold rounded-full hover:bg-lime-400 hover:scale-105 active:scale-95 transition-all shadow-[0_0_30px_rgba(163,230,53,0.3)] hover:shadow-[0_0_40px_rgba(163,230,53,0.6)] flex items-center gap-3 group"
          >
            <span>Comenzar Recorrido</span>
            <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
          </button>

          {onBack && (
            <button
              onClick={onBack}
              className="px-6 py-4 bg-white/5 hover:bg-white/10 text-white/70 hover:text-white text-sm font-medium rounded-full border border-white/15 transition-all flex items-center gap-2"
            >
              <ArrowLeft className="w-4 h-4 text-white/60" />
              <span>Volver al Menú Principal</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
