import { existsSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  buildIbizaTransitionPlan,
  IBIZA_CONTINUOUS_CHAINS,
  IBIZA_VIDEO_TOUR_NODES,
} from '../../src/config/ibizaVideoTour';

describe('Planificador bidireccional Ibiza A14', () => {
  it('incluye en public/ todos los clips de ida y reversa referenciados', () => {
    for (const node of IBIZA_VIDEO_TOUR_NODES) {
      const filePath = resolve('public', `.${node.videoUrl}`);
      expect(existsSync(filePath)).toBe(true);
      expect(statSync(filePath).size).toBeGreaterThan(0);
    }

    for (const edges of Object.values(IBIZA_CONTINUOUS_CHAINS)) {
      for (const edge of edges) {
        const fwdPath = resolve('public', `.${edge.forwardVideoUrl}`);
        const revPath = resolve('public', `.${edge.reverseVideoUrl}`);
        expect(existsSync(fwdPath)).toBe(true);
        expect(existsSync(revPath)).toBe(true);
        expect(statSync(fwdPath).size).toBeGreaterThan(0);
        expect(statSync(revPath).size).toBeGreaterThan(0);
      }
    }
  });

  it('navega 1 paso adelante y en reversa a velocidad 1.0x en Cadena A', () => {
    const forward = buildIbizaTransitionPlan('cocina-isla', 'sala-doble-altura');
    expect(forward.isContinuous).toBe(true);
    expect(forward.direction).toBe('forward');
    expect(forward.finalNodeId).toBe('sala-doble-altura');
    expect(forward.steps).toEqual([
      {
        fromNodeId: 'cocina-isla',
        toNodeId: 'sala-doble-altura',
        videoUrl: '/IBIZA A14/360/06.mp4',
        direction: 'forward',
        playbackRate: 1.0,
      },
    ]);

    const reverse = buildIbizaTransitionPlan('sala-doble-altura', 'cocina-isla');
    expect(reverse.isContinuous).toBe(true);
    expect(reverse.direction).toBe('reverse');
    expect(reverse.finalNodeId).toBe('cocina-isla');
    expect(reverse.steps).toEqual([
      {
        fromNodeId: 'sala-doble-altura',
        toNodeId: 'cocina-isla',
        videoUrl: '/IBIZA A14/360/06_rev.mp4',
        direction: 'reverse',
        playbackRate: 1.0,
      },
    ]);
  });

  it('encadena saltos lejanos en reversa con 1.65x intermedios y 1.25x al aterrizar', () => {
    const fromRearToKitchen = buildIbizaTransitionPlan('piscina-posterior', 'cocina-isla');
    expect(fromRearToKitchen.isContinuous).toBe(true);
    expect(fromRearToKitchen.direction).toBe('reverse');
    expect(fromRearToKitchen.finalNodeId).toBe('cocina-isla');
    expect(fromRearToKitchen.steps).toEqual([
      {
        fromNodeId: 'piscina-posterior',
        toNodeId: 'zona-piscina',
        videoUrl: '/IBIZA A14/360/09.mp4',
        direction: 'reverse',
        playbackRate: 1.65,
      },
      {
        fromNodeId: 'zona-piscina',
        toNodeId: 'salida-terraza',
        videoUrl: '/IBIZA A14/360/08_rev.mp4',
        direction: 'reverse',
        playbackRate: 1.65,
      },
      {
        fromNodeId: 'salida-terraza',
        toNodeId: 'sala-doble-altura',
        videoUrl: '/IBIZA A14/360/07_rev.mp4',
        direction: 'reverse',
        playbackRate: 1.65,
      },
      {
        fromNodeId: 'sala-doble-altura',
        toNodeId: 'cocina-isla',
        videoUrl: '/IBIZA A14/360/06_rev.mp4',
        direction: 'reverse',
        playbackRate: 1.25,
      },
    ]);

    const fromPoolToSocial = buildIbizaTransitionPlan('zona-piscina', 'amoblamiento-social');
    expect(fromPoolToSocial.isContinuous).toBe(true);
    expect(fromPoolToSocial.direction).toBe('reverse');
    expect(fromPoolToSocial.steps.map((s) => s.videoUrl)).toEqual([
      '/IBIZA A14/360/08_rev.mp4',
      '/IBIZA A14/360/07_rev.mp4',
      '/IBIZA A14/360/06_rev.mp4',
      '/IBIZA A14/360/05_rev.mp4',
      '/IBIZA A14/360/04_rev.mp4',
    ]);
    expect(fromPoolToSocial.steps.slice(0, -1).every((s) => s.playbackRate === 1.65)).toBe(true);
    expect(fromPoolToSocial.steps.at(-1)?.playbackRate).toBe(1.25);
  });

  it('encadena saltos lejanos hacia adelante usando 09_rev.mp4 al llegar a Deck Posterior', () => {
    const plan = buildIbizaTransitionPlan('terraza-comedor', 'piscina-posterior');
    expect(plan.isContinuous).toBe(true);
    expect(plan.direction).toBe('forward');
    expect(plan.finalNodeId).toBe('piscina-posterior');
    expect(plan.steps.map((s) => s.videoUrl)).toEqual([
      '/IBIZA A14/360/05.mp4',
      '/IBIZA A14/360/06.mp4',
      '/IBIZA A14/360/07.mp4',
      '/IBIZA A14/360/08.mp4',
      '/IBIZA A14/360/09_rev.mp4',
    ]);
    expect(plan.steps.slice(0, -1).every((s) => s.playbackRate === 1.65)).toBe(true);
    expect(plan.steps.at(-1)?.playbackRate).toBe(1.25);
  });

  it('soporta Cadena B bidireccional entre Master Suite y Vestier', () => {
    const enterVestier = buildIbizaTransitionPlan('suite-principal', 'vestier-principal');
    expect(enterVestier).toEqual({
      isContinuous: true,
      direction: 'forward',
      finalNodeId: 'vestier-principal',
      steps: [
        {
          fromNodeId: 'suite-principal',
          toNodeId: 'vestier-principal',
          videoUrl: '/IBIZA A14/360/12.mp4',
          direction: 'forward',
          playbackRate: 1.0,
        },
      ],
    });

    const backToSuite = buildIbizaTransitionPlan('vestier-principal', 'suite-principal');
    expect(backToSuite).toEqual({
      isContinuous: true,
      direction: 'reverse',
      finalNodeId: 'suite-principal',
      steps: [
        {
          fromNodeId: 'vestier-principal',
          toNodeId: 'suite-principal',
          videoUrl: '/IBIZA A14/360/12_rev.mp4',
          direction: 'reverse',
          playbackRate: 1.0,
        },
      ],
    });
  });

  it('usa corte directo 1.0x para saltos fuera de cadena o entre pisos', () => {
    const crossFloor = buildIbizaTransitionPlan('suite-principal', 'cocina-isla');
    expect(crossFloor).toEqual({
      isContinuous: false,
      direction: 'direct',
      finalNodeId: 'cocina-isla',
      steps: [
        {
          fromNodeId: 'suite-principal',
          toNodeId: 'cocina-isla',
          videoUrl: '/IBIZA A14/360/05.mp4',
          direction: 'direct',
          playbackRate: 1.0,
        },
      ],
    });

    const fromFacade = buildIbizaTransitionPlan('fachada-principal', 'cocina-isla');
    expect(fromFacade.isContinuous).toBe(false);
    expect(fromFacade.direction).toBe('direct');
    expect(fromFacade.steps[0].playbackRate).toBe(1.0);
  });

  it('repite en modo directo 1.0x cuando origen y destino son el mismo nodo', () => {
    const same = buildIbizaTransitionPlan('cocina-isla', 'cocina-isla');
    expect(same).toEqual({
      isContinuous: false,
      direction: 'direct',
      finalNodeId: 'cocina-isla',
      steps: [
        {
          fromNodeId: 'cocina-isla',
          toNodeId: 'cocina-isla',
          videoUrl: '/IBIZA A14/360/05.mp4',
          direction: 'direct',
          playbackRate: 1.0,
        },
      ],
    });
  });
});
