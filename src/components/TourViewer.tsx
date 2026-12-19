import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, Html, useProgress, DeviceOrientationControls } from '@react-three/drei';
import { Component, Suspense, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import * as THREE from 'three';
import { RoomSphere } from './RoomSphere';
import { Room } from '../data/tourData';

function ViewerUnavailable({ onRetry }: { onRetry: () => void }) {
  return <div className="absolute inset-0 flex items-center justify-center p-5 pointer-events-none">
    <div role="alert" className="max-w-sm rounded-2xl border border-white/20 bg-black/90 p-5 text-center text-white pointer-events-auto">
      <h2 className="font-semibold">El visor necesita reiniciarse</h2>
      <p className="mt-2 text-sm text-white/65">Vuelve a intentarlo para continuar el recorrido. También puedes regresar al proyecto.</p>
      <button type="button" onClick={onRetry} className="mt-4 min-h-11 rounded-xl bg-white px-5 text-sm font-bold text-black touch-manipulation">Reintentar recorrido</button>
    </div>
  </div>;
}

class ViewerBoundary extends Component<{ children: ReactNode; onRetry: () => void }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? <ViewerUnavailable onRetry={this.props.onRetry} /> : this.props.children; }
}

function RendererLifecycle({ onLost, onRestored }: { onLost: () => void; onRestored: () => void }) {
  const renderer = useThree(state => state.gl);
  useEffect(() => {
    const canvas = renderer.domElement;
    const lost = (event: Event) => { event.preventDefault(); onLost(); };
    const resume = () => {
      if (document.visibilityState === 'visible' && renderer.getContext().isContextLost()) onLost();
    };
    canvas.addEventListener('webglcontextlost', lost);
    canvas.addEventListener('webglcontextrestored', onRestored);
    document.addEventListener('visibilitychange', resume);
    return () => {
      canvas.removeEventListener('webglcontextlost', lost);
      canvas.removeEventListener('webglcontextrestored', onRestored);
      document.removeEventListener('visibilitychange', resume);
    };
  }, [renderer, onLost, onRestored]);
  return null;
}

interface CameraControllerProps {
  isTransitioning?: boolean;
  targetPosition?: [number, number, number] | null;
  room: Room;
}

function getOptimalBaseFov(width: number, height: number): number {
  if (!width || !height) return 75;
  const aspect = width / height;
  // En pantallas móviles verticales (aspect < 0.78), ampliar ligeramente el FOV vertical (84°)
  // evita el efecto "túnel" y ofrece un ángulo horizontal natural sin deformación ojo de pez.
  if (aspect < 0.62) return 85;
  if (aspect < 0.85) return 80;
  return 75;
}

function CameraController({ isTransitioning, targetPosition, room }: CameraControllerProps) {
  const { camera, gl, size } = useThree();
  const targetVecRef = useRef<THREE.Vector3 | null>(null);
  const baseFov = getOptimalBaseFov(size.width, size.height);
  const userFovRef = useRef<number>(baseFov);
  const prevRoomIdRef = useRef<string>(room.id);

  // Restablecer FOV óptimo al cambiar de ambiente o al rotar el celular (vertical <-> horizontal)
  useEffect(() => {
    const roomChanged = prevRoomIdRef.current !== room.id;
    prevRoomIdRef.current = room.id;
    userFovRef.current = baseFov;
    (camera as THREE.PerspectiveCamera).fov = baseFov;
    if (roomChanged) {
      camera.position.set(0, 0, 0.1);
    }
    camera.updateProjectionMatrix();
  }, [camera, room.id, baseFov]);

  // Gestos móviles nativos: Pinch-to-Zoom (2 dedos), doble toque para restablecer zoom y rueda en PC
  useEffect(() => {
    const dom = gl.domElement;
    if (!dom) return;

    let pinchStartDist: number | null = null;
    let pinchStartFov = userFovRef.current;
    let lastTapTime = 0;

    const getTouchDist = (t1: Touch, t2: Touch) =>
      Math.hypot(t1.clientX - t2.clientX, t1.clientY - t2.clientY);

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 2) {
        pinchStartDist = getTouchDist(e.touches[0], e.touches[1]);
        pinchStartFov = userFovRef.current;
      } else if (e.touches.length === 1) {
        const now = Date.now();
        if (now - lastTapTime < 280 && Math.abs(userFovRef.current - baseFov) > 2) {
          userFovRef.current = baseFov;
          lastTapTime = 0;
        } else {
          lastTapTime = now;
        }
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length === 2 && pinchStartDist && pinchStartDist > 12) {
        const dist = getTouchDist(e.touches[0], e.touches[1]);
        const scale = pinchStartDist / Math.max(dist, 12);
        userFovRef.current = THREE.MathUtils.clamp(pinchStartFov * scale, 42, 92);
      }
    };

    const onTouchEnd = (e: TouchEvent) => {
      if (e.touches.length < 2) {
        pinchStartDist = null;
      }
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      userFovRef.current = THREE.MathUtils.clamp(userFovRef.current + e.deltaY * 0.035, 42, 90);
    };

    dom.addEventListener('touchstart', onTouchStart, { passive: true });
    dom.addEventListener('touchmove', onTouchMove, { passive: true });
    dom.addEventListener('touchend', onTouchEnd, { passive: true });
    dom.addEventListener('touchcancel', onTouchEnd, { passive: true });
    dom.addEventListener('wheel', onWheel, { passive: false });

    return () => {
      dom.removeEventListener('touchstart', onTouchStart);
      dom.removeEventListener('touchmove', onTouchMove);
      dom.removeEventListener('touchend', onTouchEnd);
      dom.removeEventListener('touchcancel', onTouchEnd);
      dom.removeEventListener('wheel', onWheel);
    };
  }, [gl, baseFov]);

  // Manejo de transiciones cinemáticas fluidas hacia el hotspot seleccionado
  useEffect(() => {
    if (!isTransitioning) {
      camera.position.set(0, 0, 0.1);
      (camera as THREE.PerspectiveCamera).fov = userFovRef.current;
      camera.updateProjectionMatrix();
      targetVecRef.current = null;
    } else {
      if (targetPosition && targetPosition.length === 3) {
        const vec = new THREE.Vector3(...targetPosition).normalize().multiplyScalar(35);
        targetVecRef.current = vec;
      } else {
        const forward = new THREE.Vector3();
        camera.getWorldDirection(forward);
        targetVecRef.current = forward.normalize().multiplyScalar(35);
      }
    }
  }, [isTransitioning, targetPosition, camera, room.id]);

  useFrame(() => {
    const cam = camera as THREE.PerspectiveCamera;
    if (isTransitioning && targetVecRef.current) {
      camera.position.lerp(targetVecRef.current, 0.08);
      const targetFov = 42;
      if (Math.abs(cam.fov - targetFov) > 0.1) {
        cam.fov = THREE.MathUtils.lerp(cam.fov, targetFov, 0.08);
        cam.updateProjectionMatrix();
      }
    } else if (Math.abs(cam.fov - userFovRef.current) > 0.08) {
      cam.fov = THREE.MathUtils.lerp(cam.fov, userFovRef.current, 0.18);
      cam.updateProjectionMatrix();
    }
  });

  return null;
}

function Loader({ brandColor = '#9CD01A' }: { brandColor?: string }) {
  const { progress } = useProgress();
  return (
    <Html center>
      <div className="flex flex-col items-center gap-2.5 select-none pointer-events-none">
        <div className="text-white text-xs sm:text-base font-semibold whitespace-nowrap bg-black/80 px-4 py-2 sm:px-6 sm:py-3 rounded-full backdrop-blur-xl border border-white/20 shadow-2xl tracking-wide flex items-center gap-2">
          <span 
            className="w-2 h-2 rounded-full animate-ping" 
            style={{ backgroundColor: brandColor }}
          />
          <span>Cargando 360° {Math.round(progress)}%</span>
        </div>
        <div className="w-32 sm:w-48 h-1 bg-black/60 rounded-full overflow-hidden border border-white/10 shadow-inner">
          <div 
            className="h-full transition-all duration-300 ease-out" 
            style={{ 
              width: `${progress}%`,
              backgroundColor: brandColor,
              boxShadow: `0 0 8px ${brandColor}`
            }}
          />
        </div>
      </div>
    </Html>
  );
}

interface TourViewerProps {
  room: Room;
  onNavigate: (roomId: string, targetPosition?: [number, number, number]) => void;
  isTransitioning?: boolean;
  targetPosition?: [number, number, number] | null;
  isIdle?: boolean;
  isGyroEnabled?: boolean;
  brandColor?: string;
  brandName?: string;
}

export function TourViewer({
  room,
  onNavigate,
  isTransitioning,
  targetPosition,
  isIdle,
  isGyroEnabled = false,
  brandColor = '#9CD01A',
  brandName
}: TourViewerProps) {
  const [rendererKey, setRendererKey] = useState(0);
  const [contextLost, setContextLost] = useState(false);
  const restart = useCallback(() => { setContextLost(false); setRendererKey(value => value + 1); }, []);
  const markLost = useCallback(() => setContextLost(true), []);
  const isTouchDevice = typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0;
  if (!room) return null;

  return (
    <ViewerBoundary key={rendererKey} onRetry={restart}>
    <Canvas 
      camera={{ position: [0, 0, 0.1], fov: 75 }}
      dpr={isTouchDevice ? [1, 2] : [1, 2.5]}
      gl={{ 
        powerPreference: 'high-performance',
        antialias: true,
        alpha: false 
      }}
      fallback={<ViewerUnavailable onRetry={restart} />}
      style={{ touchAction: 'none', width: '100%', height: '100%' }}
    >
      <color attach="background" args={['#08080A']} />
      <RendererLifecycle onLost={markLost} onRestored={restart} />
      <CameraController isTransitioning={isTransitioning} targetPosition={targetPosition} room={room} />
      <ambientLight intensity={1} />
      
      <Suspense fallback={<Loader brandColor={brandColor} />}>
        {room.imageUrl ? (
          <RoomSphere room={room} onNavigate={onNavigate} brandColor={brandColor} />
        ) : (
          <Html center>
            <div 
              className="flex flex-col items-center text-center p-5 sm:p-8 rounded-3xl bg-[#0D0D0E]/90 backdrop-blur-2xl border shadow-2xl max-w-[85vw] sm:max-w-md pointer-events-none select-none"
              style={{
                borderColor: `${brandColor}66`,
                boxShadow: `0 20px 50px rgba(0,0,0,0.9), 0 0 30px ${brandColor}33`
              }}
            >
              <span 
                className="w-2.5 h-2.5 rounded-full animate-ping mb-3" 
                style={{ backgroundColor: brandColor, boxShadow: `0 0 10px ${brandColor}` }}
              />
              <span 
                className="text-[10px] font-mono uppercase tracking-[0.25em] font-bold mb-1"
                style={{ color: brandColor }}
              >
                {brandName || 'AMHO CONSTRUCCIONES'} • VISTA 360°
              </span>
              <h3 className="text-lg sm:text-2xl font-black text-white tracking-tight mb-2">
                {room.name || 'Ambiente Arquitectónico'}
              </h3>
              <p className="text-xs text-white/70 leading-relaxed mb-3">
                {room.description || 'Espacio preparado y listo para recibir la imagen equirectangular 360°.'}
              </p>
            </div>
          </Html>
        )}
      </Suspense>

      {/* 
        Controles de Navegación 360° Adaptativos:
        1. Si el usuario activa el giroscopio en celular, la cámara rota físicamente al mover el teléfono.
        2. Si no, OrbitControls gestiona el arrastre táctil natural sin bloquear el navegador.
      */}
      {isGyroEnabled ? (
        <DeviceOrientationControls makeDefault />
      ) : (
        <OrbitControls 
          enabled={!isTransitioning}
          enableZoom={false} 
          enablePan={false} 
          touches={{ ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.ROTATE }}
          enableDamping={true}
          dampingFactor={0.08}
          rotateSpeed={isTouchDevice ? -0.55 : -0.65}
          autoRotate={isIdle && !isTransitioning}
          autoRotateSpeed={0.35}
        />
      )}
    </Canvas>
    {contextLost && <ViewerUnavailable onRetry={restart} />}
    </ViewerBoundary>
  );
}
