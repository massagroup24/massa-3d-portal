import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { getProjectFromSupabase, logProjectVisit } from '../supabase';
import { Project, projectsData, resolveCanonicalProjectId } from '../data/tourData';
import { TourContainer } from './TourContainer';
import { WelcomeScreen } from './WelcomeScreen';
import { ArrowLeft } from 'lucide-react';
import { MassaLoadingScreen } from './common/MassaLoadingScreen';

export function ClientViewer() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [project, setProject] = useState<Project | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [started, setStarted] = useState(false);
  const [currentRoomId, setCurrentRoomId] = useState<string | null>(null);

  const canonicalId = resolveCanonicalProjectId(id);
  const localSeed = projectsData[canonicalId];
  const isUnbrandedRoute = Boolean(localSeed?.unbranded);

  useEffect(() => {
    let cancelled = false;
    async function loadProject(refresh = false) {
      if (!id) return;
      try {
        if (!refresh) setLoading(true);
        setError(null);
        const resolvedId = resolveCanonicalProjectId(id);
        const remoteProj = await getProjectFromSupabase(resolvedId).catch(() => null);
        const proj = remoteProj || projectsData[resolvedId] || null;
        if (cancelled) return;
        if (!proj || (!proj.rooms && resolvedId !== 'project_ibiza_a14')) {
          setProject(null);
          setError('Proyecto no disponible o recorrido no publicado.');
          return;
        }
        setProject(proj);
        if (!refresh) logProjectVisit(proj.id, proj.name);
        const firstRoomId = Object.keys(proj.rooms || {})[0];
        const validRoomId = proj.rooms?.[proj.initialRoomId] ? proj.initialRoomId : firstRoomId;
        setCurrentRoomId((previous) =>
          previous && proj.rooms?.[previous] ? previous : validRoomId || null
        );
      } catch {
        if (!cancelled) {
          setProject(null);
          setError('Error de conexión al cargar el proyecto.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    setProject(null);
    setStarted(false);
    const resume = () => {
      if (document.visibilityState === 'visible') void loadProject(true);
    };
    document.addEventListener('visibilitychange', resume);
    void loadProject();
    const timer = window.setInterval(() => {
      void loadProject(true);
    }, 240000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', resume);
    };
  }, [id]);

  // Título e icono de pestaña neutros (sin membrete de ninguna empresa) para recorridos independientes (ej. HACIENDA B3)
  useEffect(() => {
    const activeProject = project || localSeed;
    const unbranded = Boolean(project?.unbranded ?? isUnbrandedRoute);
    if (!activeProject && !unbranded) return;

    const prevTitle = document.title;
    const displayName = activeProject?.name || 'Recorrido 360°';
    document.title = unbranded
      ? `${displayName} · Recorrido Virtual 360°`
      : `${displayName} · Recorrido 360°`;

    if (!unbranded) {
      return () => {
        document.title = prevTitle;
      };
    }

    const replaceHeadLink = (
      selector: string,
      rel: string,
      href: string,
      type?: string
    ): { prevHref: string | null; prevType: string | null } => {
      const existing = Array.from(document.head.querySelectorAll<HTMLLinkElement>(selector));
      const prevHref = existing[0]?.getAttribute('href') ?? null;
      const prevType = existing[0]?.getAttribute('type') ?? null;
      existing.forEach((el) => el.parentNode?.removeChild(el));
      const next = document.createElement('link');
      next.rel = rel;
      if (type) next.type = type;
      next.href = href;
      document.head.appendChild(next);
      return { prevHref, prevType };
    };

    const prevIcon = replaceHeadLink(
      'link[rel="icon"], link[rel="shortcut icon"]',
      'icon',
      '/tour-360-icon.svg',
      'image/svg+xml'
    );
    const pngFallback = document.createElement('link');
    pngFallback.rel = 'alternate icon';
    pngFallback.type = 'image/png';
    pngFallback.href = '/tour-360-icon.png';
    document.head.appendChild(pngFallback);

    const prevAppleIcon = replaceHeadLink(
      'link[rel="apple-touch-icon"]',
      'apple-touch-icon',
      '/tour-360-icon.png'
    );
    const prevManifest = replaceHeadLink(
      'link[rel="manifest"]',
      'manifest',
      '/manifest-360.json'
    );

    const appleTitleMeta = document.head.querySelector<HTMLMetaElement>(
      'meta[name="apple-mobile-web-app-title"]'
    );
    const prevAppleTitle = appleTitleMeta?.getAttribute('content') ?? null;
    if (appleTitleMeta) {
      appleTitleMeta.setAttribute('content', `${displayName} · 360°`);
    }

    return () => {
      document.title = prevTitle;
      pngFallback.parentNode?.removeChild(pngFallback);
      replaceHeadLink(
        'link[rel="icon"], link[rel="shortcut icon"]',
        'icon',
        prevIcon.prevHref || '/massa-cube-transparent.png',
        prevIcon.prevType || 'image/png'
      );
      replaceHeadLink(
        'link[rel="apple-touch-icon"]',
        'apple-touch-icon',
        prevAppleIcon.prevHref || '/massa-cube-transparent.png'
      );
      replaceHeadLink(
        'link[rel="manifest"]',
        'manifest',
        prevManifest.prevHref || '/manifest.json'
      );
      if (appleTitleMeta && prevAppleTitle !== null) {
        appleTitleMeta.setAttribute('content', prevAppleTitle);
      }
    };
  }, [project, localSeed, isUnbrandedRoute]);

  if (loading) {
    if (isUnbrandedRoute) {
      return (
        <div className="fixed inset-0 min-h-[100dvh] bg-[#08090C] flex flex-col items-center justify-center gap-4 px-6 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] text-center select-none">
          <span className="text-xs font-mono uppercase tracking-[0.28em] text-white/60">
            Cargando Recorrido 360°
          </span>
          <h1 className="text-2xl sm:text-3xl font-black uppercase tracking-tight text-white">
            {localSeed?.name || 'Recorrido 360°'}
          </h1>
          <div className="w-40 h-[2px] rounded-full bg-white/10 overflow-hidden">
            <div className="h-full w-1/2 bg-white/80 rounded-full animate-pulse" />
          </div>
        </div>
      );
    }
    return <MassaLoadingScreen message="MASSA 360°" subMessage="CARGANDO RECORRIDO INMERSIVO" />;
  }

  if (error || !project) {
    return (
      <div className="fixed inset-0 min-h-[100dvh] bg-[#050508] flex flex-col items-center justify-center gap-5 text-center px-4 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] overflow-y-auto">
        <h1 className="text-3xl text-white font-bold">Recorrido no disponible</h1>
        <p className="text-white/70 max-w-md">{error || 'Proyecto no encontrado'}</p>
        {!isUnbrandedRoute && (
          <button
            onClick={() => navigate('/')}
            className="px-6 py-3 bg-white/10 hover:bg-white/20 border border-white/20 rounded-2xl text-white font-semibold flex items-center gap-2 transition-all shadow-xl mt-2"
          >
            <ArrowLeft className="w-5 h-5 text-lime-400" />
            <span>Volver al Portal Principal</span>
          </button>
        )}
      </div>
    );
  }

  const isUnbranded = Boolean(project.unbranded);
  const shareSlug = project.shareSlug || project.id;
  const directShareUrl =
    typeof window !== 'undefined' ? `${window.location.origin}/tour/${shareSlug}` : undefined;
  const brandColor = isUnbranded
    ? '#E4E4E7'
    : project.id === 'project_hacienda_f22'
    ? '#DFC47B'
    : undefined;

  if (!started) {
    return (
      <WelcomeScreen
        projectName={project.name}
        onStart={() => setStarted(true)}
        onBack={isUnbranded ? undefined : () => navigate('/')}
        unbranded={isUnbranded}
        accentColor={brandColor}
        coverImage={project.heroImage || project.thumbnail}
        shareUrl={directShareUrl}
        sceneCount={Object.keys(project.rooms || {}).length}
        floorCount={Object.keys(project.floorPlans || {}).length || undefined}
      />
    );
  }

  if ((!currentRoomId || !project.rooms?.[currentRoomId]) && project.id !== 'project_ibiza_a14') {
    return null;
  }

  return (
    <TourContainer
      currentRoom={currentRoomId ? project.rooms?.[currentRoomId] : undefined}
      rooms={project.rooms || {}}
      minimapImage={project.minimapImage}
      floorPlans={project.floorPlans}
      projectName={project.name}
      brandLogo={
        isUnbranded
          ? undefined
          : project.id === 'project_hacienda_f22'
          ? '/branding/amho-horizontal-white.png'
          : undefined
      }
      brandColor={brandColor}
      hideBrandLogo={isUnbranded}
      shareUrl={directShareUrl}
      onNavigate={setCurrentRoomId}
      onBackToHome={isUnbranded ? () => setStarted(false) : () => navigate('/')}
    />
  );
}
