import type { CompiledMap } from '@mes/shared';
import type { MapOverviewDef } from 'virtual:map-index';
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { ensureMap, loadMap, mapIds, mapLoaded } from '../content';
import { groundFloor } from './map-layers';
import { MapPicture, northOf, zoneLabels } from './map-tab';
import { Segmented } from './kit';

/*
 * A map seen from above for the menu's deploy screen (2026-11-09): the in-raid map tab's
 * drawing (footprints, water, named zones) with every extraction on it. The footprints are a
 * picture made at build time (map-index.mjs), so picking a map neither fetches nor compiles
 * it: that, and an SVG element per footprint, froze a phone for seconds. Those open in
 * every raid are solid green; the ones only some raids open are dashed amber. A map with
 * floors opens on its ground floor, with buttons to see the others (2026-11-11).
 */

/** Maps compiled for the admin pages' drawings (overviewMap), kept for the page's life (a few, compiled once each). */
const compiled = new Map<string, CompiledMap>();

/** The maps whose fetch failed: not asked for again on every draw. */
const failed = new Set<string>();

/** Whether a map is still on its way: overviewMap has none yet, but will. */
export function mapPending(id: string): boolean {
  return mapIds().includes(id) && !mapLoaded(id) && !failed.has(id);
}

/**
 * A map for drawing, or null: one not fetched yet is asked for and comes later (mapPending);
 * one that can't be fetched or compiled never does. Compiled once, the first time it's here.
 */
export function overviewMap(id: string): CompiledMap | null {
  let map = compiled.get(id);
  if (!map) {
    if (!mapLoaded(id)) {
      // Fetched on the first ask; useFetched (use-fetched.ts) draws the asker again with it.
      if (mapPending(id))
        ensureMap(id).catch((err: unknown) => {
          failed.add(id);
          console.error(`map overview: ${id}`, err);
        });
      return null;
    }
    try {
      map = loadMap(id);
    } catch (err) {
      console.error(`map overview: ${id}`, err);
      return null;
    }
    compiled.set(id, map);
  }
  return map;
}

export function MapOverview({ map }: { map: MapOverviewDef }): ReactNode {
  // The floor shown, for the map it was picked on; another map starts on its ground floor.
  const [pick, setPick] = useState<{ map: MapOverviewDef; floor: number } | null>(null);
  const floor = pick?.map === map ? pick.floor : groundFloor(map);
  const floors = map.floors;
  const { frame } = map;
  const svgRef = useRef<SVGSVGElement>(null);
  const [size, setSize] = useState({ w: 1, h: 1 });
  useLayoutEffect(() => {
    const el = svgRef.current;
    if (!el) return;
    const measure = (): void => setSize({ w: el.clientWidth || 1, h: el.clientHeight || 1 });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  // A little margin round the map, so edge extractions' names aren't cut off.
  const pad = Math.max(frame.w, frame.h) * 0.04;
  const view = {
    x: frame.x - pad,
    z: frame.z - pad,
    w: frame.w + 2 * pad,
    h: frame.h + 2 * pad,
  };
  // Meters per screen pixel, so labels and lines are the same size on any screen.
  const k = Math.max(view.w / size.w, view.h / size.h);
  const font = 10 * k;
  const label = (x: number, z: number, text: string, fill: string, key: string): ReactNode => (
    <text
      key={key}
      x={x}
      y={z}
      fontSize={font}
      fontWeight={600}
      fill={fill}
      stroke="rgb(0 0 0 / 0.75)"
      strokeWidth={3 * k}
      paintOrder="stroke"
      textAnchor="middle"
      dominantBaseline="middle"
    >
      {text}
    </text>
  );
  const extractions = map.zones.filter((z) => z.extraction);
  return (
    <>
      <svg
        ref={svgRef}
        className="map-overview"
        viewBox={`${view.x} ${view.z} ${view.w} ${view.h}`}
        preserveAspectRatio="xMidYMid meet"
        role="img"
        aria-label={`${map.name} from above`}
      >
        <MapPicture map={map} floor={floor} />
        {map.zones
          .filter((zone) => !zone.extraction)
          .map((zone) => (
            <polygon
              key={zone.id}
              points={zone.points.map(([x, z]) => `${x},${z}`).join(' ')}
              fill="rgb(255 255 255 / 0.06)"
              stroke="rgb(255 255 255 / 0.45)"
              strokeWidth={1.2 * k}
              strokeDasharray={`${4 * k} ${4 * k}`}
            />
          ))}
        {zoneLabels({ ...map, markers: [] }, font).map(([x, z, zone]) =>
          label(x, z, zone.name, '#f2efe6', `z-${zone.id}`),
        )}
        {extractions.map((p) => {
          const maybe = !!p.extraction?.rotating;
          return (
            <polygon
              key={p.id}
              points={p.points.map(([x, z]) => `${x},${z}`).join(' ')}
              fill={maybe ? 'rgb(227 163 58 / 0.18)' : 'rgb(157 255 176 / 0.2)'}
              stroke={maybe ? '#e3a33a' : '#9dffb0'}
              strokeWidth={2 * k}
              strokeDasharray={maybe ? `${5 * k} ${3 * k}` : undefined}
            />
          );
        })}
        {extractions.map((p) => {
          const n = p.points.length;
          const x = p.points.reduce((a, q) => a + q[0], 0) / n;
          return label(
            x,
            northOf(p) - font,
            p.name,
            p.extraction?.rotating ? '#f3c472' : '#b9ffca',
            `e-${p.id}`,
          );
        })}
      </svg>
      {floors && floors.length > 1 && (
        <Segmented
          stack
          className="map-overview-floors"
          label="Floor"
          value={floor}
          onChange={(i) => setPick({ map, floor: i })}
          options={[...floors.keys()].reverse().map((i) => ({ id: i, label: floors[i]!.name }))}
        />
      )}
    </>
  );
}
