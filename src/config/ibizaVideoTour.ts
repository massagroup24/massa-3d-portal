export type IbizaTourZone = 'exterior' | 'social' | 'privado';
export type IbizaMinimapFloor = 'isometria' | 'planta-1' | 'planta-2';

export interface IbizaTourLink {
  targetId: string;
  label: string;
  direction?: 'forward' | 'back' | 'explore';
}

export interface IbizaVideoTourNode {
  id: string;
  code: string;
  title: string;
  shortTitle: string;
  subtitle: string;
  description: string;
  videoUrl: string;
  zone: IbizaTourZone;
  floor: IbizaMinimapFloor;
  floorLabel: string;
  cota: string;
  durationSec: number;
  minimapPosition: { x: number; y: number };
  /** Posición opcional sobre la vista Isométrica Exterior (t = 0.15s de ISO-PLANTA.mp4) */
  isometricPosition?: { x: number; y: number };
  /** Indica que este nodo también debe mostrarse en Planta 1 además de Isometría */
  showOnPlanta1?: boolean;
  continuousNextId?: string;
  links: IbizaTourLink[];
}

export const IBIZA_MINIMAP_FLOORS: Record<
  IbizaMinimapFloor,
  { id: IbizaMinimapFloor; label: string; shortLabel: string; timeSec: number; areaLabel: string; imageUrl: string }
> = {
  isometria: {
    id: 'isometria',
    label: 'Isometría 3D',
    shortLabel: 'Isometría',
    timeSec: 0.15,
    areaLabel: '700,00 m² Lote A14',
    imageUrl: '/IBIZA A14/web/iso-exterior.webp',
  },
  'planta-1': {
    id: 'planta-1',
    label: 'Planta 1 & Exterior',
    shortLabel: 'Planta 1',
    timeSec: 4.15,
    areaLabel: '236,89 m² + Piscina',
    imageUrl: '/IBIZA A14/web/iso-planta-1.webp',
  },
  'planta-2': {
    id: 'planta-2',
    label: 'Planta 2 · Suites',
    shortLabel: 'Planta 2',
    timeSec: 6.95,
    areaLabel: '168,00 m² Privados',
    imageUrl: '/IBIZA A14/web/iso-planta-2.webp',
  },
};

export const IBIZA_VIDEO_TOUR_NODES: IbizaVideoTourNode[] = [
  {
    id: 'construccion',
    code: '00',
    title: 'Construcción',
    shortTitle: 'Construcción',
    subtitle: 'Lote A14 → Volumetría & Fachada',
    description: 'Secuencia evolutiva desde el lote inicial hasta la entrega arquitectónica de la fachada principal al atardecer.',
    videoUrl: '/IBIZA A14/360/01.mp4',
    zone: 'exterior',
    floor: 'isometria',
    floorLabel: 'Exterior · Lote A14',
    cota: 'Nivel +0.00 m',
    durationSec: 7.5,
    minimapPosition: { x: 36, y: 87 },
    isometricPosition: { x: 62, y: 79 },
    showOnPlanta1: true,
    links: [
      { targetId: 'fachada-principal', label: 'Ver Fachada Principal', direction: 'forward' },
      { targetId: 'amoblamiento-social', label: 'Ingresar a la Vivienda', direction: 'explore' },
    ],
  },
  {
    id: 'fachada-principal',
    code: '01',
    title: 'Fachada Principal',
    shortTitle: 'Fachada',
    subtitle: 'Pórtico vehicular & acceso peatonal',
    description: 'Paneo frontal destacando el voladizo de cubierta, pérgola del garaje, iluminación rasante y hall de acceso.',
    videoUrl: '/IBIZA A14/360/02.mp4',
    zone: 'exterior',
    floor: 'isometria',
    floorLabel: 'Exterior · Fachada',
    cota: 'Nivel +0.00 m',
    durationSec: 7.5,
    minimapPosition: { x: 58, y: 84 },
    isometricPosition: { x: 78, y: 69 },
    showOnPlanta1: true,
    links: [
      { targetId: 'amoblamiento-social', label: 'Entrar a Zona Social', direction: 'forward' },
      { targetId: 'piscina-posterior', label: 'Ir a Fachada Posterior', direction: 'explore' },
    ],
  },
  {
    id: 'amoblamiento-social',
    code: '02',
    title: 'Amoblamiento Social',
    shortTitle: 'Ingreso Social',
    subtitle: 'Espacio diáfano interior – exterior',
    description: 'Transformación animada del núcleo social: sala principal, comedor, terraza cubierta y mobiliario exterior.',
    videoUrl: '/IBIZA A14/360/03.mp4',
    zone: 'social',
    floor: 'planta-1',
    floorLabel: 'Primer Piso · Social',
    cota: 'Nivel +0.18 m',
    durationSec: 7.5,
    minimapPosition: { x: 52, y: 68 },
    continuousNextId: 'terraza-comedor',
    links: [
      { targetId: 'terraza-comedor', label: 'Avanzar a Comedor', direction: 'forward' },
      { targetId: 'fachada-principal', label: 'Salir a Fachada', direction: 'back' },
    ],
  },
  {
    id: 'terraza-comedor',
    code: '03',
    title: 'Transición a Comedor',
    shortTitle: 'Terraza → Comedor',
    subtitle: 'Conexión terraza cubierta & escalera',
    description: 'Desplazamiento fluido atravesando el salón hacia el comedor en mármol y el jardín interior bajo escalera.',
    videoUrl: '/IBIZA A14/360/04.mp4',
    zone: 'social',
    floor: 'planta-1',
    floorLabel: 'Primer Piso · Social',
    cota: 'Nivel +0.18 m',
    durationSec: 4.5,
    minimapPosition: { x: 43, y: 60 },
    continuousNextId: 'cocina-isla',
    links: [
      { targetId: 'cocina-isla', label: 'Entrar a Cocina Integral', direction: 'forward' },
      { targetId: 'amoblamiento-social', label: 'Volver a Vista Social', direction: 'back' },
    ],
  },
  {
    id: 'cocina-isla',
    code: '04',
    title: 'Cocina & Isla Central',
    shortTitle: 'Cocina',
    subtitle: 'Cava, carpintería retroiluminada & barra',
    description: 'Recorrido envolvente por la cocina integral de concepto abierto con isla monolítica y visual al comedor.',
    videoUrl: '/IBIZA A14/360/05.mp4',
    zone: 'social',
    floor: 'planta-1',
    floorLabel: 'Primer Piso · Social',
    cota: 'Nivel +0.18 m',
    durationSec: 7.5,
    minimapPosition: { x: 35, y: 60 },
    continuousNextId: 'sala-doble-altura',
    links: [
      { targetId: 'sala-doble-altura', label: 'Ir a Sala Doble Altura', direction: 'forward' },
      { targetId: 'terraza-comedor', label: 'Volver a Comedor', direction: 'back' },
    ],
  },
  {
    id: 'sala-doble-altura',
    code: '05',
    title: 'Sala Doble Altura',
    shortTitle: 'Sala Principal',
    subtitle: 'Salón principal, chimenea & visual piscina',
    description: 'Paneo continuo desde la isla hacia el comedor, mueble audiovisual en doble altura y apertura total al jardín.',
    videoUrl: '/IBIZA A14/360/06.mp4',
    zone: 'social',
    floor: 'planta-1',
    floorLabel: 'Primer Piso · Social',
    cota: 'Nivel +0.18 m',
    durationSec: 9.5,
    minimapPosition: { x: 52, y: 60 },
    continuousNextId: 'salida-terraza',
    links: [
      { targetId: 'salida-terraza', label: 'Salir a Terraza', direction: 'forward' },
      { targetId: 'cocina-isla', label: 'Volver a Cocina', direction: 'back' },
      { targetId: 'suite-principal', label: 'Subir a Suite Principal', direction: 'explore' },
    ],
  },
  {
    id: 'salida-terraza',
    code: '06',
    title: 'Terraza Lounge',
    shortTitle: 'Terraza',
    subtitle: 'Porche cubierto & BBQ exterior',
    description: 'Transición directa desde la sala pasando los ventanales corredizos hacia la zona lounge cubierta y cocineta BBQ.',
    videoUrl: '/IBIZA A14/360/07.mp4',
    zone: 'social',
    floor: 'planta-1',
    floorLabel: 'Primer Piso · Terraza',
    cota: 'Nivel +0.15 m',
    durationSec: 3.5,
    minimapPosition: { x: 53, y: 49 },
    continuousNextId: 'zona-piscina',
    links: [
      { targetId: 'zona-piscina', label: 'Avanzar a Piscina', direction: 'forward' },
      { targetId: 'habitacion-piscina', label: 'Entrar a Hab. 1° Piso', direction: 'explore' },
    ],
  },
  {
    id: 'zona-piscina',
    code: '07',
    title: 'Piscina & Pantalla LED',
    shortTitle: 'Piscina',
    subtitle: 'Asoleadoras sumergidas & jardín',
    description: 'Apertura panorámica hacia la piscina iluminada, zona de asoleadoras y pantalla LED cinematográfica en muro.',
    videoUrl: '/IBIZA A14/360/08.mp4',
    zone: 'exterior',
    floor: 'planta-1',
    floorLabel: 'Exterior · Piscina',
    cota: 'Nivel +0.00 m',
    durationSec: 3.5,
    minimapPosition: { x: 50, y: 17 },
    isometricPosition: { x: 26, y: 43 },
    links: [
      { targetId: 'piscina-posterior', label: 'Rodeo Deck & Fachada Trasera', direction: 'forward' },
      { targetId: 'salida-terraza', label: 'Volver a Terraza', direction: 'back' },
    ],
  },
  {
    id: 'piscina-posterior',
    code: '08',
    title: 'Deck & Fachada Posterior',
    shortTitle: 'Fachada Trasera',
    subtitle: 'Jacuzzi, deck en madera & vista integral',
    description: 'Vuelo orbital completo desde la piscina rodeando el jacuzzi hasta el deck posterior y la vista integral nocturna.',
    videoUrl: '/IBIZA A14/360/09_rev.mp4',
    zone: 'exterior',
    floor: 'planta-1',
    floorLabel: 'Exterior · Posterior',
    cota: 'Nivel +0.00 m',
    durationSec: 9.5,
    minimapPosition: { x: 35, y: 14 },
    isometricPosition: { x: 18, y: 49 },
    links: [
      { targetId: 'habitacion-piscina', label: 'Ir a Habitación 1° Piso', direction: 'forward' },
      { targetId: 'zona-piscina', label: 'Volver a Zona Piscina', direction: 'back' },
    ],
  },
  {
    id: 'habitacion-piscina',
    code: '09',
    title: 'Habitación Auxiliar 1° Piso',
    shortTitle: 'Hab. 1° Piso',
    subtitle: 'Suite de huéspedes con vista a piscina',
    description: 'Suite privada en planta baja con ventanal esquinero panorámico hacia la piscina, mueble de TV y cama king.',
    videoUrl: '/IBIZA A14/360/10.mp4',
    zone: 'privado',
    floor: 'planta-1',
    floorLabel: 'Primer Piso · Privado',
    cota: 'Nivel +0.18 m',
    durationSec: 7.5,
    minimapPosition: { x: 66, y: 49 },
    links: [
      { targetId: 'suite-principal', label: 'Subir a Master Suite (P2)', direction: 'forward' },
      { targetId: 'salida-terraza', label: 'Salir a Terraza Social', direction: 'back' },
    ],
  },
  {
    id: 'suite-principal',
    code: '10',
    title: 'Master Suite Principal',
    shortTitle: 'Master Suite',
    subtitle: 'Recámara principal en Segundo Piso',
    description: 'Suite principal con muro cabecero retroiluminado en piedra y madera, gran ventanal lateral y conexión directa al vestier.',
    videoUrl: '/IBIZA A14/360/11.mp4',
    zone: 'privado',
    floor: 'planta-2',
    floorLabel: 'Segundo Piso · Principal',
    cota: 'Nivel +3.55 m',
    durationSec: 5.5,
    minimapPosition: { x: 34, y: 51 },
    continuousNextId: 'vestier-principal',
    links: [
      { targetId: 'vestier-principal', label: 'Entrar al Vestier', direction: 'forward' },
      { targetId: 'bano-principal', label: 'Ir al Baño Principal', direction: 'explore' },
    ],
  },
  {
    id: 'vestier-principal',
    code: '11',
    title: 'Vestier Principal',
    shortTitle: 'Vestier',
    subtitle: 'Isla central en mármol & vitrinas LED',
    description: 'Transición continua desde la Master Suite hacia el vestidor con carpintería en vidrio bronce, isla joyero y luminaria de autor.',
    videoUrl: '/IBIZA A14/360/12.mp4',
    zone: 'privado',
    floor: 'planta-2',
    floorLabel: 'Segundo Piso · Principal',
    cota: 'Nivel +3.55 m',
    durationSec: 4.5,
    minimapPosition: { x: 34, y: 66 },
    links: [
      { targetId: 'bano-principal', label: 'Pasar al Baño Principal', direction: 'forward' },
      { targetId: 'suite-principal', label: 'Volver a Master Suite', direction: 'back' },
    ],
  },
  {
    id: 'bano-principal',
    code: '12',
    title: 'Baño Principal',
    shortTitle: 'Baño Principal',
    subtitle: 'Doble lavamanos & jardín interior cenital',
    description: 'Baño spa revestido en piedra natural y madera cálida con espejos suspendidos, iluminación cenital y jardín interior.',
    videoUrl: '/IBIZA A14/360/13.mp4',
    zone: 'privado',
    floor: 'planta-2',
    floorLabel: 'Segundo Piso · Principal',
    cota: 'Nivel +3.55 m',
    durationSec: 4.5,
    minimapPosition: { x: 34, y: 78 },
    links: [
      { targetId: 'habitacion-infantil', label: 'Ir a Habitación Infantil', direction: 'forward' },
      { targetId: 'vestier-principal', label: 'Volver al Vestier', direction: 'back' },
    ],
  },
  {
    id: 'habitacion-infantil',
    code: '13',
    title: 'Habitación Auxiliar B (Infantil)',
    shortTitle: 'Hab. Infantil',
    subtitle: 'Suite temática con terraza panorámica',
    description: 'Recámara infantil en paleta azul y arena con mural ilustrado, iluminación indirecta en cabecero y salida a balcón frontal.',
    videoUrl: '/IBIZA A14/360/14.mp4',
    zone: 'privado',
    floor: 'planta-2',
    floorLabel: 'Segundo Piso · Suites',
    cota: 'Nivel +3.55 m',
    durationSec: 5.5,
    minimapPosition: { x: 67, y: 76 },
    continuousNextId: 'closet-infantil',
    links: [
      { targetId: 'closet-infantil', label: 'Ver Clóset & Tocador', direction: 'forward' },
      { targetId: 'habitacion-juvenil', label: 'Ir a Habitación Juvenil', direction: 'explore' },
    ],
  },
  {
    id: 'closet-infantil',
    code: '14',
    title: 'Clóset & Tocador Infantil',
    shortTitle: 'Clóset Infantil',
    subtitle: 'Carpintería a medida & nichos iluminados',
    description: 'Detalle del mueble vestidor con vitrina vertical iluminada para colección y lavamanos auxiliar integrado en mármol.',
    videoUrl: '/IBIZA A14/360/15.mp4',
    zone: 'privado',
    floor: 'planta-2',
    floorLabel: 'Segundo Piso · Suites',
    cota: 'Nivel +3.55 m',
    durationSec: 3.5,
    minimapPosition: { x: 66, y: 68 },
    links: [
      { targetId: 'habitacion-juvenil', label: 'Ir a Habitación Juvenil', direction: 'forward' },
      { targetId: 'habitacion-infantil', label: 'Volver a Hab. Infantil', direction: 'back' },
    ],
  },
  {
    id: 'habitacion-juvenil',
    code: '15',
    title: 'Habitación Auxiliar C (Juvenil)',
    shortTitle: 'Hab. Juvenil',
    subtitle: 'Estudio integrado, tonos salmón & balcón',
    description: 'Recámara auxiliar con escritorio de estudio integrado, mural botánico en paleta cálida y acceso a balcón hacia el jardín.',
    videoUrl: '/IBIZA A14/360/16.mp4',
    zone: 'privado',
    floor: 'planta-2',
    floorLabel: 'Segundo Piso · Suites',
    cota: 'Nivel +3.55 m',
    durationSec: 7.5,
    minimapPosition: { x: 67, y: 51 },
    links: [
      { targetId: 'construccion', label: 'Reiniciar Recorrido (00)', direction: 'explore' },
      { targetId: 'closet-infantil', label: 'Volver a Clóset Infantil', direction: 'back' },
    ],
  },
];

export interface IbizaChainEdge {
  fromId: string;
  toId: string;
  forwardVideoUrl: string;
  reverseVideoUrl: string;
}

export interface IbizaTransitionStep {
  fromNodeId: string;
  toNodeId: string;
  videoUrl: string;
  direction: 'forward' | 'reverse' | 'direct';
  playbackRate: number;
}

export interface IbizaTransitionPlan {
  steps: IbizaTransitionStep[];
  isContinuous: boolean;
  direction: 'forward' | 'reverse' | 'direct';
  finalNodeId: string;
}

/** Cadenas arquitectónicas continuas donde cada clip encaja cuadro a cuadro en ambos sentidos */
export const IBIZA_CONTINUOUS_CHAINS: Record<string, IbizaChainEdge[]> = {
  'social-exterior': [
    {
      fromId: 'amoblamiento-social',
      toId: 'terraza-comedor',
      forwardVideoUrl: '/IBIZA A14/360/04.mp4',
      reverseVideoUrl: '/IBIZA A14/360/04_rev.mp4',
    },
    {
      fromId: 'terraza-comedor',
      toId: 'cocina-isla',
      forwardVideoUrl: '/IBIZA A14/360/05.mp4',
      reverseVideoUrl: '/IBIZA A14/360/05_rev.mp4',
    },
    {
      fromId: 'cocina-isla',
      toId: 'sala-doble-altura',
      forwardVideoUrl: '/IBIZA A14/360/06.mp4',
      reverseVideoUrl: '/IBIZA A14/360/06_rev.mp4',
    },
    {
      fromId: 'sala-doble-altura',
      toId: 'salida-terraza',
      forwardVideoUrl: '/IBIZA A14/360/07.mp4',
      reverseVideoUrl: '/IBIZA A14/360/07_rev.mp4',
    },
    {
      fromId: 'salida-terraza',
      toId: 'zona-piscina',
      forwardVideoUrl: '/IBIZA A14/360/08.mp4',
      reverseVideoUrl: '/IBIZA A14/360/08_rev.mp4',
    },
    {
      fromId: 'zona-piscina',
      toId: 'piscina-posterior',
      forwardVideoUrl: '/IBIZA A14/360/09_rev.mp4',
      reverseVideoUrl: '/IBIZA A14/360/09.mp4',
    },
  ],
  'master-suite': [
    {
      fromId: 'suite-principal',
      toId: 'vestier-principal',
      forwardVideoUrl: '/IBIZA A14/360/12.mp4',
      reverseVideoUrl: '/IBIZA A14/360/12_rev.mp4',
    },
  ],
};

function getChainOrderedNodeIds(edges: IbizaChainEdge[]): string[] {
  if (edges.length === 0) return [];
  return [edges[0].fromId, ...edges.map((e) => e.toId)];
}

/**
 * Construye el plan de vuelo óptimo entre dos espacios:
 * - Mismo espacio: repite el clip directo del nodo a 1.0x.
 * - Misma cadena continua: recorre las aristas paso a paso (adelante o en reversa),
 *   acelerando tramos intermedios (1.65x) y suavizando el aterrizaje final (1.25x) en saltos largos.
 * - Espacios independientes o entre pisos: corte directo al video del destino a 1.0x.
 */
export function buildIbizaTransitionPlan(
  fromNodeId: string,
  toNodeId: string
): IbizaTransitionPlan {
  const targetNode = IBIZA_VIDEO_TOUR_NODES.find((n) => n.id === toNodeId);
  const fallbackNode = IBIZA_VIDEO_TOUR_NODES[0];
  const resolvedTarget = targetNode || fallbackNode;

  if (fromNodeId === resolvedTarget.id) {
    return {
      steps: [
        {
          fromNodeId,
          toNodeId: resolvedTarget.id,
          videoUrl: resolvedTarget.videoUrl,
          direction: 'direct',
          playbackRate: 1.0,
        },
      ],
      isContinuous: false,
      direction: 'direct',
      finalNodeId: resolvedTarget.id,
    };
  }

  for (const edges of Object.values(IBIZA_CONTINUOUS_CHAINS)) {
    const chainNodes = getChainOrderedNodeIds(edges);
    const fromIdx = chainNodes.indexOf(fromNodeId);
    const toIdx = chainNodes.indexOf(resolvedTarget.id);

    if (fromIdx !== -1 && toIdx !== -1) {
      const isForward = toIdx > fromIdx;
      const hops = Math.abs(toIdx - fromIdx);
      const direction: 'forward' | 'reverse' = isForward ? 'forward' : 'reverse';
      const steps: IbizaTransitionStep[] = [];

      if (isForward) {
        for (let i = fromIdx; i < toIdx; i++) {
          const edge = edges[i];
          const isLastStep = i === toIdx - 1;
          const playbackRate = hops === 1 ? 1.0 : isLastStep ? 1.25 : 1.65;
          steps.push({
            fromNodeId: edge.fromId,
            toNodeId: edge.toId,
            videoUrl: edge.forwardVideoUrl,
            direction: 'forward',
            playbackRate,
          });
        }
      } else {
        for (let i = fromIdx - 1; i >= toIdx; i--) {
          const edge = edges[i];
          const isLastStep = i === toIdx;
          const playbackRate = hops === 1 ? 1.0 : isLastStep ? 1.25 : 1.65;
          steps.push({
            fromNodeId: edge.toId,
            toNodeId: edge.fromId,
            videoUrl: edge.reverseVideoUrl,
            direction: 'reverse',
            playbackRate,
          });
        }
      }

      return {
        steps,
        isContinuous: true,
        direction,
        finalNodeId: resolvedTarget.id,
      };
    }
  }

  return {
    steps: [
      {
        fromNodeId,
        toNodeId: resolvedTarget.id,
        videoUrl: resolvedTarget.videoUrl,
        direction: 'direct',
        playbackRate: 1.0,
      },
    ],
    isContinuous: false,
    direction: 'direct',
    finalNodeId: resolvedTarget.id,
  };
}

