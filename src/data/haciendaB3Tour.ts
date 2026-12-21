import type { Hotspot, Project, Room } from './tourData';

/**
 * Convierte coordenadas fraccionales (pxFrac: 0..1 izq->der, pyFrac: 0..1 arriba->abajo)
 * de una imagen equirectangular 2:1 a coordenadas 3D [x, y, z] sobre la esfera invertida
 * (`<mesh scale={[-1, 1, 1]}><sphereGeometry args={[500, 96, 64]} /></mesh>`).
 */
function uvToSphere3D(pxFrac: number, pyFrac: number, radius = 485): [number, number, number] {
  const phi = pxFrac * 2 * Math.PI;
  const theta = pyFrac * Math.PI;
  const x = Number((radius * Math.cos(phi) * Math.sin(theta)).toFixed(2));
  const y = Number((radius * Math.cos(theta)).toFixed(2));
  const z = Number((radius * Math.sin(phi) * Math.sin(theta)).toFixed(2));
  return [x, y, z];
}

function hs(id: string, pxFrac: number, pyFrac: number, targetRoom: string, label: string): Hotspot {
  return {
    id,
    position: uvToSphere3D(pxFrac, pyFrac),
    targetRoom,
    label,
  };
}

export const HACIENDA_B3_ACCENT = '#E4E4E7';

export const HACIENDA_B3_FLOOR_PLANS: Record<string, string> = {
  'Piso 1': '/HACIENDA B3/web/P-01-PP.webp',
  'Piso 2': '/HACIENDA B3/web/P-02-PP.webp',
  'Piso 3': '/HACIENDA B3/web/P-03-PP.webp',
};

export const HACIENDA_B3_ROOMS: Record<string, Room> = {
  room_hb3_01_entrada: {
    id: 'room_hb3_01_entrada',
    name: 'Fachada & Acceso Principal',
    description: 'Perspectiva esquinera exterior con pórtico en doble altura, escalinata curva en mármol e iluminación arquitectónica cálida.',
    imageUrl: '/HACIENDA B3/PP/01 Entrada PP.jpeg',
    floorLevel: 'Piso 1',
    floorPlanImage: HACIENDA_B3_FLOOR_PLANS['Piso 1'],
    minimapPosition: { x: 63, y: 80 },
    hotspots: [
      hs('hb3_01_to_02', 0.495, 0.52, 'room_hb3_02_sala_comedor', 'Ingresar a Sala & Comedor'),
      hs('hb3_01_to_07', 0.585, 0.53, 'room_hb3_07_terraza', 'Ir a Terraza & Jardín'),
      hs('hb3_01_to_16', 0.46, 0.28, 'room_hb3_16_terraza_3p', 'Subir a Terraza 3° Piso'),
    ],
  },

  room_hb3_02_sala_comedor: {
    id: 'room_hb3_02_sala_comedor',
    name: 'Sala, Comedor & Cocina',
    description: 'Núcleo social en doble altura con sofá orgánico, comedor principal, cocina abierta con isla central y conexión directa a la terraza.',
    imageUrl: '/HACIENDA B3/PP/02 Comedor - sala.jpeg',
    floorLevel: 'Piso 1',
    floorPlanImage: HACIENDA_B3_FLOOR_PLANS['Piso 1'],
    minimapPosition: { x: 53, y: 54 },
    hotspots: [
      hs('hb3_02_to_08', 0.21, 0.45, 'room_hb3_08_pasillo_2p', 'Subir a Pasillo 2° Piso'),
      hs('hb3_02_to_01', 0.29, 0.54, 'room_hb3_01_entrada', 'Salir a Acceso Principal'),
      hs('hb3_02_to_04', 0.39, 0.53, 'room_hb3_04_hab_1p', 'Habitación 1° Piso'),
      hs('hb3_02_to_03', 0.445, 0.56, 'room_hb3_03_bano_social', 'Baño Social'),
      hs('hb3_02_to_06', 0.51, 0.53, 'room_hb3_06_patio_ropas', 'Zona de Ropas'),
      hs('hb3_02_to_07', 0.67, 0.53, 'room_hb3_07_terraza', 'Salir a Terraza & Jardín'),
    ],
  },

  room_hb3_03_bano_social: {
    id: 'room_hb3_03_bano_social',
    name: 'Baño Social',
    description: 'Baño de visitas revestido en piedra travertino con lavamanos metálico sobre mesón curvo e iluminación indirecta.',
    imageUrl: '/HACIENDA B3/PP/03 Bano social.jpeg',
    floorLevel: 'Piso 1',
    floorPlanImage: HACIENDA_B3_FLOOR_PLANS['Piso 1'],
    minimapPosition: { x: 40.5, y: 65 },
    hotspots: [
      hs('hb3_03_to_02', 0.955, 0.55, 'room_hb3_02_sala_comedor', 'Volver a Sala & Comedor'),
    ],
  },

  room_hb3_04_hab_1p: {
    id: 'room_hb3_04_hab_1p',
    name: 'Habitación Primer Piso',
    description: 'Habitación en planta baja con escritorio integrado, carpintería en madera cálida y baño privado.',
    imageUrl: '/HACIENDA B3/PP/04 Hab. primer piso.jpeg',
    floorLevel: 'Piso 1',
    floorPlanImage: HACIENDA_B3_FLOOR_PLANS['Piso 1'],
    minimapPosition: { x: 50, y: 69 },
    hotspots: [
      hs('hb3_04_to_05', 0.25, 0.53, 'room_hb3_05_hab_1p_wc', 'Entrar a Baño Privado'),
      hs('hb3_04_to_02', 0.425, 0.52, 'room_hb3_02_sala_comedor', 'Salir a Sala & Comedor'),
    ],
  },

  room_hb3_05_hab_1p_wc: {
    id: 'room_hb3_05_hab_1p_wc',
    name: 'Baño Habitación 1° Piso',
    description: 'Baño privado de la habitación de primer nivel con cabina de ducha curva en cristal y espejo retroiluminado.',
    imageUrl: '/HACIENDA B3/PP/05 Habit. primer piso WC.jpeg',
    floorLevel: 'Piso 1',
    floorPlanImage: HACIENDA_B3_FLOOR_PLANS['Piso 1'],
    minimapPosition: { x: 40.5, y: 72 },
    hotspots: [
      hs('hb3_05_to_04', 0.71, 0.53, 'room_hb3_04_hab_1p', 'Volver a Habitación 1° Piso'),
    ],
  },

  room_hb3_06_patio_ropas: {
    id: 'room_hb3_06_patio_ropas',
    name: 'Zona de Ropas',
    description: 'Área independiente de lavandería con ventilación cruzada por celosías metálicas y almacenamiento vertical.',
    imageUrl: '/HACIENDA B3/PP/06. Patio de ropa.jpeg',
    floorLevel: 'Piso 1',
    floorPlanImage: HACIENDA_B3_FLOOR_PLANS['Piso 1'],
    minimapPosition: { x: 33, y: 68 },
    hotspots: [
      hs('hb3_06_to_02', 0.25, 0.52, 'room_hb3_02_sala_comedor', 'Volver a Cocina & Comedor'),
      hs('hb3_06_to_03', 0.25, 0.62, 'room_hb3_03_bano_social', 'Ir a Baño Social'),
    ],
  },

  room_hb3_07_terraza: {
    id: 'room_hb3_07_terraza',
    name: 'Terraza Cubierta & Jardín',
    description: 'Terraza exterior con cielo raso curvo en madera, comedor al aire libre, sala lounge y visual abierta hacia la piscina y kiosco.',
    imageUrl: '/HACIENDA B3/PP/07. Terraza.jpeg',
    floorLevel: 'Piso 1',
    floorPlanImage: HACIENDA_B3_FLOOR_PLANS['Piso 1'],
    minimapPosition: { x: 44, y: 41 },
    hotspots: [
      hs('hb3_07_to_02', 0.5, 0.52, 'room_hb3_02_sala_comedor', 'Entrar a Sala & Comedor'),
      hs('hb3_07_to_01', 0.18, 0.53, 'room_hb3_01_entrada', 'Ir a Fachada Principal'),
    ],
  },

  room_hb3_08_pasillo_2p: {
    id: 'room_hb3_08_pasillo_2p',
    name: 'Pasillo 2° Piso & Doble Altura',
    description: 'Puente y circulación del segundo nivel con baranda curva en cristal sobre la sala en doble altura y conexión a las tres suites.',
    imageUrl: '/HACIENDA B3/PP/08. Pasillo 2p.jpeg',
    floorLevel: 'Piso 2',
    floorPlanImage: HACIENDA_B3_FLOOR_PLANS['Piso 2'],
    minimapPosition: { x: 59, y: 62 },
    hotspots: [
      hs('hb3_08_to_02', 0.23, 0.62, 'room_hb3_02_sala_comedor', 'Bajar a Sala & Comedor'),
      hs('hb3_08_to_16', 0.16, 0.45, 'room_hb3_16_terraza_3p', 'Subir a Terraza 3° Piso'),
      hs('hb3_08_to_09', 0.465, 0.55, 'room_hb3_09_hab1_2p', 'Habitación 1 · 2° Piso'),
      hs('hb3_08_to_11', 0.535, 0.55, 'room_hb3_11_hab2_2p', 'Habitación 2 · 2° Piso'),
      hs('hb3_08_to_13', 0.5, 0.49, 'room_hb3_13_master_suite', 'Master Suite Principal'),
    ],
  },

  room_hb3_09_hab1_2p: {
    id: 'room_hb3_09_hab1_2p',
    name: 'Habitación 1 · 2° Piso',
    description: 'Suite frontal en segundo nivel con clóset piso-techo, salida a balcón cubierto y baño privado.',
    imageUrl: '/HACIENDA B3/PP/09. Hab. 1 - 2P.jpeg',
    floorLevel: 'Piso 2',
    floorPlanImage: HACIENDA_B3_FLOOR_PLANS['Piso 2'],
    minimapPosition: { x: 51, y: 69 },
    hotspots: [
      hs('hb3_09_to_08', 0.21, 0.53, 'room_hb3_08_pasillo_2p', 'Salir a Pasillo 2° Piso'),
      hs('hb3_09_to_10', 0.88, 0.53, 'room_hb3_10_hab1_2p_wc', 'Entrar a Baño Privado'),
    ],
  },

  room_hb3_10_hab1_2p_wc: {
    id: 'room_hb3_10_hab1_2p_wc',
    name: 'Baño Habitación 1 · 2° Piso',
    description: 'Baño en suite con lavamanos esculpido en mármol, espejo curvo retroiluminado y ducha con perfilería negra.',
    imageUrl: '/HACIENDA B3/PP/10. Hab 1 - 2P WC.jpeg',
    floorLevel: 'Piso 2',
    floorPlanImage: HACIENDA_B3_FLOOR_PLANS['Piso 2'],
    minimapPosition: { x: 42, y: 69 },
    hotspots: [
      hs('hb3_10_to_09', 0.72, 0.53, 'room_hb3_09_hab1_2p', 'Volver a Habitación 1'),
    ],
  },

  room_hb3_11_hab2_2p: {
    id: 'room_hb3_11_hab2_2p',
    name: 'Habitación 2 · 2° Piso',
    description: 'Suite posterior con zona de estudio, vestidor integrado y ventanal panorámico hacia el jardín y la piscina.',
    imageUrl: '/HACIENDA B3/PP/11. Hab. 2 - 2P.jpeg',
    floorLevel: 'Piso 2',
    floorPlanImage: HACIENDA_B3_FLOOR_PLANS['Piso 2'],
    minimapPosition: { x: 51, y: 42 },
    hotspots: [
      hs('hb3_11_to_12', 0.725, 0.53, 'room_hb3_12_hab2_2p_wc', 'Entrar a Baño Privado'),
      hs('hb3_11_to_08', 0.805, 0.53, 'room_hb3_08_pasillo_2p', 'Salir a Pasillo 2° Piso'),
    ],
  },

  room_hb3_12_hab2_2p_wc: {
    id: 'room_hb3_12_hab2_2p_wc',
    name: 'Baño Habitación 2 · 2° Piso',
    description: 'Baño privado con cabina en vidrio ahumado, espejo orgánico retroiluminado y lavamanos en piedra natural.',
    imageUrl: '/HACIENDA B3/PP/12. Hab. 2 - 2P WC.jpeg',
    floorLevel: 'Piso 2',
    floorPlanImage: HACIENDA_B3_FLOOR_PLANS['Piso 2'],
    minimapPosition: { x: 54, y: 54 },
    hotspots: [
      hs('hb3_12_to_11', 0.945, 0.56, 'room_hb3_11_hab2_2p', 'Volver a Habitación 2'),
    ],
  },

  room_hb3_13_master_suite: {
    id: 'room_hb3_13_master_suite',
    name: 'Master Suite Principal',
    description: 'Recámara principal en segundo piso con terraza privada hacia la piscina, muro cabecero en madera y acceso directo al vestier.',
    imageUrl: '/HACIENDA B3/PP/13. Hab PP.jpeg',
    floorLevel: 'Piso 2',
    floorPlanImage: HACIENDA_B3_FLOOR_PLANS['Piso 2'],
    minimapPosition: { x: 33, y: 53 },
    hotspots: [
      hs('hb3_13_to_08', 0.165, 0.54, 'room_hb3_08_pasillo_2p', 'Salir a Pasillo 2° Piso'),
      hs('hb3_13_to_14', 0.265, 0.52, 'room_hb3_14_vestier_master', 'Entrar a Vestier Principal'),
    ],
  },

  room_hb3_14_vestier_master: {
    id: 'room_hb3_14_vestier_master',
    name: 'Vestier Master Suite',
    description: 'Vestidor walk-in con vitrinas curvas en vidrio bronce iluminadas, carpintería en roble y paso directo al baño principal.',
    imageUrl: '/HACIENDA B3/PP/14. Vestier PP.jpeg',
    floorLevel: 'Piso 2',
    floorPlanImage: HACIENDA_B3_FLOOR_PLANS['Piso 2'],
    minimapPosition: { x: 34, y: 67 },
    hotspots: [
      hs('hb3_14_to_13', 0.5, 0.53, 'room_hb3_13_master_suite', 'Volver a Master Suite'),
      hs('hb3_14_to_15', 0.965, 0.56, 'room_hb3_15_wc_master', 'Entrar a Baño Principal'),
    ],
  },

  room_hb3_15_wc_master: {
    id: 'room_hb3_15_wc_master',
    name: 'Baño Master Suite',
    description: 'Baño principal tipo spa revestido en mármol calacatta con tina exenta junto al ventanal, doble lavamanos curvo suspendido y ducha en cristal.',
    imageUrl: '/HACIENDA B3/PP/15-WC PP.jpeg?v=3',
    floorLevel: 'Piso 2',
    floorPlanImage: HACIENDA_B3_FLOOR_PLANS['Piso 2'],
    minimapPosition: { x: 37, y: 77 },
    hotspots: [
      hs('hb3_15_to_14', 0.813, 0.53, 'room_hb3_14_vestier_master', 'Volver a Vestier Principal'),
    ],
  },

  room_hb3_16_terraza_3p: {
    id: 'room_hb3_16_terraza_3p',
    name: 'Terraza Lounge 3° Piso',
    description: 'Terraza panorámica abierta en tercer nivel con pérgola cubierta, sala exterior con fogatero y jardineras perimetrales.',
    imageUrl: '/HACIENDA B3/PP/16. Terraza 3P.jpeg',
    floorLevel: 'Piso 3',
    floorPlanImage: HACIENDA_B3_FLOOR_PLANS['Piso 3'],
    minimapPosition: { x: 55, y: 56 },
    hotspots: [
      hs('hb3_16_to_08', 0.425, 0.51, 'room_hb3_08_pasillo_2p', 'Bajar a Pasillo 2° Piso'),
      hs('hb3_16_to_01', 0.14, 0.54, 'room_hb3_01_entrada', 'Vista Fachada Principal'),
    ],
  },
};

export const HACIENDA_B3_PROJECT: Project = {
  id: 'project_hacienda_b3',
  shareSlug: 'hacienda-b3',
  unbranded: true,
  published: true,
  name: 'HACIENDA B3',
  tagline: 'Residencia contemporánea de tres niveles con sala en doble altura, cuatro habitaciones con baño privado y terraza lounge en tercer piso.',
  description: 'Recorrido virtual 360° interactivo por los tres niveles de Hacienda B3: fachada, área social integrada, habitaciones en primer y segundo piso, Master Suite y terraza superior.',
  category: 'villa',
  categoryLabel: 'Residencia Unifamiliar · 3 Niveles',
  location: 'Lote B3',
  zone: 'Hacienda • Lote B3',
  bedrooms: 4,
  bathrooms: 5,
  parkingSpaces: 3,
  status: 'disponible',
  statusLabel: 'Recorrido 360° Activo',
  progress: 100,
  hasTour360: true,
  featured: true,
  heroImage: '/HACIENDA B3/PP/01 Entrada PP.jpeg',
  thumbnail: '/HACIENDA B3/PP/01 Entrada PP.jpeg',
  minimapImage: HACIENDA_B3_FLOOR_PLANS['Piso 1'],
  floorPlans: HACIENDA_B3_FLOOR_PLANS,
  initialRoomId: 'room_hb3_01_entrada',
  tourType: '360_spheres',
  highlights: [
    '16 escenas panorámicas 360° conectadas en 3 niveles',
    'Zona social en doble altura integrada a terraza y jardín con piscina',
    'Master Suite con terraza privada, vestier iluminado y baño con tina exenta',
    'Terraza lounge panorámica en tercer piso con pérgola y fogatero',
  ],
  rooms: HACIENDA_B3_ROOMS,
};
