export interface ProjectVisualPlan {
  id: string;
  title: string;
  imageUrl: string;
}

export interface AnimatedFloorPlanStage {
  id: string;
  title: string;
  shortTitle: string;
  timeSec: number;
  areaLabel?: string;
  description: string;
  stillImageUrl?: string;
  frameImageUrl?: string;
  mobileImageUrl?: string;
}

export interface ProjectAnimatedFloorPlanConfig {
  videoUrl: string;
  reverseVideoUrl?: string;
  posterUrl: string;
  durationSec: number;
  stages: AnimatedFloorPlanStage[];
}

// Imágenes ilustradas creadas fuera de la plataforma. Añadir aquí su ruta o URL
// cuando estén disponibles; los planos técnicos del tour se gestionan aparte.
export const PROJECT_VISUAL_PLANS: Record<string, ProjectVisualPlan[]> = {
  project_hacienda_f22: [
    { id: 'nivel-1', title: 'Primer piso', imageUrl: '/PLANOS 2D F22/PLANTA 1.png' },
    { id: 'nivel-2', title: 'Segundo piso', imageUrl: '/PLANOS 2D F22/PLANTA 2.png' },
    { id: 'nivel-3', title: 'Tercer piso', imageUrl: '/PLANOS 2D F22/PLANTA 3.png' },
  ],
  project_ibiza_a14: [
    { id: 'nivel-1', title: 'Primer piso', imageUrl: '/IBIZA A14/PLANTA 1.jpg' },
    { id: 'nivel-2', title: 'Segundo piso', imageUrl: '/IBIZA A14/PLANTA 2.jpg' },
  ],
};

// Configuración de animación interactiva de plantas por transición de video
export const PROJECT_ANIMATED_FLOOR_PLANS: Record<string, ProjectAnimatedFloorPlanConfig> = {
  project_ibiza_a14: {
    videoUrl: '/IBIZA A14/web/iso-planta-fwd.mp4',
    reverseVideoUrl: '/IBIZA A14/web/iso-planta-rev.mp4',
    posterUrl: '/IBIZA A14/web/iso-planta-1.webp',
    durationSec: 9.57,
    stages: [
      {
        id: 'iso-exterior',
        title: 'Isométrica Exterior',
        shortTitle: 'Exterior',
        timeSec: 0.15,
        areaLabel: '700,00 m² Lote',
        description: 'Volumetría exterior completa con cubierta, aleros, car-port y zona de piscina.',
        stillImageUrl: '/IBIZA A14/01-F004.jpg',
        frameImageUrl: '/IBIZA A14/web/iso-exterior.webp',
      },
      {
        id: 'nivel-1',
        title: 'Primer Piso',
        shortTitle: 'Planta 1',
        timeSec: 4.15,
        areaLabel: '236,89 m²',
        description: 'Área social integrada, cocina con isla, estudio, habitación auxiliar, deck y piscina (59,32 m²).',
        stillImageUrl: '/IBIZA A14/PLANTA 1.jpg',
        frameImageUrl: '/IBIZA A14/web/iso-planta-1.webp',
        mobileImageUrl: '/IBIZA A14/web/iso-planta-1-crop.webp',
      },
      {
        id: 'nivel-2',
        title: 'Segundo Piso',
        shortTitle: 'Planta 2',
        timeSec: 6.95,
        areaLabel: '168,00 m²',
        description: 'Master Suite con vestier y baño privado, doble altura y suites auxiliares con balcón.',
        stillImageUrl: '/IBIZA A14/PLANTA 2.jpg',
        frameImageUrl: '/IBIZA A14/web/iso-planta-2.webp',
        mobileImageUrl: '/IBIZA A14/web/iso-planta-2-crop.webp',
      },
      {
        id: 'cubierta',
        title: 'Cubierta & Cierre',
        shortTitle: 'Cubierta',
        timeSec: 9.45,
        areaLabel: '264,10 m²',
        description: 'Sistema de cubierta arquitectónica con voladizos perimetrales e iluminación cenital.',
        frameImageUrl: '/IBIZA A14/web/iso-cubierta.webp',
      },
    ],
  },
};
