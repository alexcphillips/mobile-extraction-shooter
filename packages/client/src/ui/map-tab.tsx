import {
  extractionsOf,
  type Character,
  type CompiledMap,
  type CompiledMarker,
  type MapZone,
  type SimState,
} from '@mes/shared';
import type { MapOverviewDef } from 'virtual:map-index';
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { overviewOf, warmMapIndex } from '../content';
import {
  floorAt,
  mapLayers,
  mapLayersIn,
  type Footprint,
  type Frame,
  type MapLayers,
} from './map-layers';
import { formatMoney } from './money';
import { Segmented } from './kit';
import { useFetched } from './use-fetched';

/*
 * The map tab (session 11b): an SVG drawn from the map data, looking straight down with
 * −z up. Everything that stands is drawn as its footprint in its own color, highest on
 * top. A map with `floors` (2026-11-09) is shown a floor at a time, cut CUT_ABOVE over it
 * as the editor's cutaway is, so a covered building shows its rooms, not its roof; what's
 * well below the floor shown (an atrium's ground floor) is dimmed. Then named zones, map
 * labels, your extraction points and you (no quest spots since
 * 2026-11-11: the objective's text and the map labels say where). The view is framed on what's
 * built, not the whole terrain.
 *
 * What stands is never an SVG element each here: a map has tens of thousands, which froze a
 * phone for seconds mid-raid. The whole map is the picture made at build time (MapPicture);
 * near you is a canvas of what's round you (GroundCanvas), drawn again only once you've
 * walked NEAR_STEP. A map the build has no picture of is a canvas at both.
 */

/** How wide the "near me" view is, in meters. */
const NEAR = 60;
/** Near you, the ground is drawn this much wider than the view, to last while you walk. */
const NEAR_STEP = 12;

/** The ground, water and footprints, drawn in map meters; what's below the floor dimmed. */
export function MapGround({ layers: drawn }: { layers: MapLayers }): ReactNode {
  const { base, layers } = drawn;
  const shape = (f: Footprint, i: number): ReactNode =>
    f.points ? (
      <polygon key={i} points={f.points} fill={f.fill} />
    ) : (
      <circle key={i} cx={f.cx} cy={f.cz} r={f.r} fill={f.fill} />
    );
  const g = base.ground;
  return (
    <g>
      <rect x={g.x} y={g.z} width={g.w} height={g.h} fill={base.groundColor} />
      {base.water.map(([x, z, w, h], i) => (
        <rect key={i} x={x} y={z} width={w + 0.05} height={h + 0.05} fill={base.waterColor} />
      ))}
      {base.roads.map((r, i) => (
        <polygon key={`r${i}`} points={r.points} fill={r.fill} />
      ))}
      {layers.below.length > 0 && (
        <>
          {layers.below.map(shape)}
          <rect x={g.x} y={g.z} width={g.w} height={g.h} fill="rgb(0 0 0 / 0.45)" />
        </>
      )}
      {layers.on.map(shape)}
    </g>
  );
}

/** A floor's picture from the map index, over the map's terrain. */
export function MapPicture({ map, floor }: { map: MapOverviewDef; floor: number }): ReactNode {
  // a map without floors has one picture, from above
  const picture = map.pictures[Math.max(0, floor)]!;
  const g = map.ground;
  return (
    <image
      key={picture}
      href={`${import.meta.env.BASE_URL}${picture}`}
      x={g.x}
      y={g.z}
      width={g.w}
      height={g.h}
      preserveAspectRatio="none"
    />
  );
}

/** What MapGround draws, on a canvas (ctx in map meters). */
function drawGround(ctx: CanvasRenderingContext2D, { base, layers }: MapLayers): void {
  const g = base.ground;
  const rect = (x: number, z: number, w: number, h: number, fill: string): void => {
    ctx.fillStyle = fill;
    ctx.fillRect(x, z, w, h);
  };
  const shapes = (list: readonly Footprint[]): void => {
    for (const f of list) {
      ctx.fillStyle = f.fill;
      if (f.points) ctx.fill(new Path2D(`M${f.points}Z`));
      else {
        ctx.beginPath();
        ctx.arc(f.cx, f.cz, f.r, 0, 2 * Math.PI);
        ctx.fill();
      }
    }
  };
  rect(g.x, g.z, g.w, g.h, base.groundColor);
  for (const [x, z, w, h] of base.water) rect(x, z, w + 0.05, h + 0.05, base.waterColor);
  for (const r of base.roads) {
    ctx.fillStyle = r.fill;
    ctx.fill(new Path2D(`M${r.points}Z`));
  }
  if (layers.below.length) {
    shapes(layers.below);
    rect(g.x, g.z, g.w, g.h, 'rgb(0 0 0 / 0.45)');
  }
  shapes(layers.on);
}

/** The ground of an area under the map's SVG: drawn when it changes, only moved otherwise. */
function GroundCanvas({
  layers,
  area,
  left,
  top,
  k,
}: {
  layers: MapLayers;
  area: Frame;
  /** Where the area's corner is in the pane, in CSS pixels. */
  left: number;
  top: number;
  /** Meters per CSS pixel. */
  k: number;
}): ReactNode {
  const ref = useRef<HTMLCanvasElement>(null);
  const { x, z, w, h } = area;
  useLayoutEffect(() => {
    const canvas = ref.current!;
    const scale = window.devicePixelRatio / k;
    canvas.width = Math.ceil(w * scale);
    canvas.height = Math.ceil(h * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0);
    ctx.translate(-x, -z);
    drawGround(ctx, layers);
  }, [layers, x, z, w, h, k]);
  return (
    <canvas
      ref={ref}
      className="raid-map-ground"
      aria-hidden="true"
      style={{ width: w / k, height: h / k, transform: `translate(${left}px, ${top}px)` }}
    />
  );
}

type Label = { x: number; z: number; text: string; big: boolean; key: string };

/**
 * Where names go, biggest first (areas, then zones by size, then places), leaving out one
 * that would run into one already placed (zoomed in, they part and both show). Widths are
 * guessed from the number of letters.
 */
export function placeLabels(labels: readonly Label[], font: number): Label[] {
  const out: Label[] = [];
  const placed: [number, number, number, number][] = [];
  for (const l of labels) {
    const size = l.big ? font * 1.35 : font;
    const hw = l.text.length * size * 0.3;
    const hh = size * 0.6;
    if (
      placed.some(
        ([px, pz, pw, ph]) => Math.abs(px - l.x) < pw + hw && Math.abs(pz - l.z) < ph + hh,
      )
    ) {
      continue;
    }
    placed.push([l.x, l.z, hw, hh]);
    out.push(l);
  }
  return out;
}

const zoneArea = (zone: MapZone): number => {
  const xs = zone.points.map((p) => p[0]);
  const zs = zone.points.map((p) => p[1]);
  return (Math.max(...xs) - Math.min(...xs)) * (Math.max(...zs) - Math.min(...zs));
};

/**
 * Where each named zone's name goes (for the menu's overview): its middle, biggest zones
 * first, leaving out one that would run into one already placed.
 */
export function zoneLabels(
  map: Pick<CompiledMap, 'markers' | 'zones' | 'floors'>,
  font: number,
): [number, number, MapZone][] {
  const byId = new Map(map.zones.map((z) => [`z-${z.id}`, z]));
  return placeLabels(
    labelsOn(map, NaN).filter((l) => byId.has(l.key)),
    font,
  ).map((l) => [l.x, l.z, byId.get(l.key)!]);
}

type MapLabel = Extract<CompiledMarker, { type: 'mapLabel' }>;

/** The names on a floor: map labels on it (areas first), and named zones, biggest first. */
function labelsOn(
  map: Pick<CompiledMap, 'markers' | 'zones' | 'floors'>,
  floor: number,
): Label[] {
  const marks = map.markers.filter(
    (m): m is MapLabel => m.type === 'mapLabel' && floorAt(map.floors, m.y) === floor,
  );
  const mark = (m: MapLabel): Label => ({
    x: m.x,
    z: m.z,
    text: m.text,
    big: m.size === 'area',
    key: `l-${m.id}`,
  });
  const zones = map.zones
    .filter((z) => !z.extraction)
    .sort((a, b) => zoneArea(b) - zoneArea(a))
    .map((zone): Label => {
      const n = zone.points.length;
      return {
        x: zone.points.reduce((a, p) => a + p[0], 0) / n,
        z: zone.points.reduce((a, p) => a + p[1], 0) / n,
        text: zone.name,
        big: false,
        key: `z-${zone.id}`,
      };
    });
  return [
    ...marks.filter((m) => m.size === 'area').map(mark),
    ...zones,
    ...marks.filter((m) => m.size !== 'area').map(mark),
  ];
}

interface Props {
  map: CompiledMap;
  sim: SimState;
  player: Character;
  /** Bumped on each redraw, so your arrow moves. */
  version: number;
}

const EXTRACT = '#9dffb0';

export function MapTab({ map, sim, player }: Props): ReactNode {
  const floors = map.floors;
  const [floor, setFloor] = useState(() => floorAt(floors, player.y));
  // The map index has the whole map's picture; the menu asked for it, unless it was skipped.
  useEffect(warmMapIndex, []);
  useFetched();
  const overview = overviewOf(map);
  const t = map.world.terrain;
  const terrain = { x: t.minX, z: t.minZ, w: t.cols * t.cellSize, h: t.rows * t.cellSize };
  const [near, setNear] = useState(false);
  const svgRef = useRef<SVGSVGElement>(null);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  useLayoutEffect(() => {
    const el = svgRef.current;
    if (!el) return;
    const measure = (): void => setSize({ w: el.clientWidth || 1, h: el.clientHeight || 1 });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // No picture of it (null; undefined is one on its way): worked out here.
  const whole = useMemo(
    () => (overview === null && !near ? mapLayers(map, floor) : null),
    [overview, near, map, floor],
  );
  const view = near
    ? { x: player.x - NEAR / 2, z: player.z - NEAR / 2, w: NEAR, h: NEAR }
    : (overview?.frame ?? whole?.base.frame ?? terrain);
  // Meters per screen pixel, so labels and lines stay the same size at either zoom.
  const pane = size ?? { w: 1, h: 1 };
  const k = Math.max(view.w / pane.w, view.h / pane.h);
  // What the pane shows: the view, and as much more as its shape leaves room for.
  const shown = {
    x: view.x + view.w / 2 - (pane.w * k) / 2,
    z: view.z + view.h / 2 - (pane.h * k) / 2,
  };

  // Near you: a canvas of a little more than the pane shows, in steps as you walk.
  const nearX = Math.round(player.x / NEAR_STEP) * NEAR_STEP;
  const nearZ = Math.round(player.z / NEAR_STEP) * NEAR_STEP;
  const nearW = pane.w * k + NEAR_STEP;
  const nearH = pane.h * k + NEAR_STEP;
  const measured = size !== null;
  const round = useMemo(() => {
    if (!near || !measured) return null;
    const area = { x: nearX - nearW / 2, z: nearZ - nearH / 2, w: nearW, h: nearH };
    return { area, layers: mapLayersIn(map, floor, area) };
  }, [near, measured, map, floor, nearX, nearZ, nearW, nearH]);
  const canvas = round ?? (whole && measured ? { area: terrain, layers: whole } : null);

  const font = 11 * k;
  const label = (l: Label, fill: string, dim = false): ReactNode => {
    // Kept inside the view, so a long name by the edge isn't cut off.
    const hw = Math.min(l.text.length * (l.big ? font * 1.35 : font) * 0.3, view.w / 2);
    const x = Math.min(view.x + view.w - hw, Math.max(view.x + hw, l.x));
    return (
      <text
        key={l.key}
        x={x}
        y={l.z}
        fontSize={l.big ? font * 1.35 : font}
        fontWeight={l.big ? 700 : 600}
        fill={fill}
        opacity={dim ? 0.55 : 1}
        stroke="rgb(0 0 0 / 0.7)"
        strokeWidth={3 * k}
        paintOrder="stroke"
        textAnchor="middle"
        dominantBaseline="middle"
      >
        {l.text}
      </text>
    );
  };
  /** ↑ or ↓ for something on another floor than the one shown, else nothing. */
  const away = (y: number): string => {
    const at = floorAt(floors, y);
    return at === floor ? '' : at > floor ? ' ↑' : ' ↓';
  };

  // Yours: those your spawn allows (sim/raid.ts extractionsOf).
  const extractions = extractionsOf(sim, player);
  const arrow = 9 * k;
  const playerAway = away(player.y) !== '';

  return (
    <div className="raid-map">
      {canvas && (
        <GroundCanvas
          layers={canvas.layers}
          area={canvas.area}
          left={(canvas.area.x - shown.x) / k}
          top={(canvas.area.z - shown.z) / k}
          k={k}
        />
      )}
      <svg
        ref={svgRef}
        className="raid-map-svg"
        viewBox={`${view.x} ${view.z} ${view.w} ${view.h}`}
        preserveAspectRatio="xMidYMid meet"
      >
        {!near && overview && <MapPicture map={overview} floor={floor} />}
        {map.zones
          .filter((zone) => !zone.extraction)
          .map((zone) => (
            <polygon
              key={zone.id}
              points={zone.points.map(([x, z]) => `${x},${z}`).join(' ')}
              fill="rgb(255 255 255 / 0.07)"
              stroke="rgb(255 255 255 / 0.55)"
              strokeWidth={1.5 * k}
              strokeDasharray={`${5 * k} ${4 * k}`}
            />
          ))}
        {placeLabels(labelsOn(map, floor), font).map((l) => label(l, '#f2efe6'))}
        {extractions.map((p) => {
          const dim = away(p.y) !== '';
          return (
            <g key={p.id} opacity={dim ? 0.5 : 1}>
              <polygon
                points={p.points.map(([x, z]) => `${x},${z}`).join(' ')}
                fill="rgb(157 255 176 / 0.35)"
                stroke={EXTRACT}
                strokeWidth={2 * k}
                strokeDasharray={dim ? `${4 * k} ${3 * k}` : undefined}
              />
              {/* A way-out sign: a door with an arrow leaving it. */}
              <g transform={`translate(${p.x} ${p.z}) scale(${k})`}>
                <circle r={8} fill="#1d5e2c" stroke={EXTRACT} strokeWidth={1.5} />
                <path
                  d="M -4 -4.5 L -4 4.5 M -1.5 0 L 4.5 0 M 2 -2.5 L 4.5 0 L 2 2.5"
                  fill="none"
                  stroke="#fff"
                  strokeWidth={1.6}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </g>
            </g>
          );
        })}
        {extractions.map((p) =>
          label(
            {
              x: p.x,
              z: northOf(p) - font,
              text:
                p.name +
                (p.pay ? ` · ${formatMoney(p.pay)}` : '') +
                (p.noBackpack ? ' · no backpack' : '') +
                away(p.y),
              big: false,
              key: `e-${p.id}`,
            },
            '#b9ffca',
            away(p.y) !== '',
          ),
        )}
        <g
          transform={`translate(${player.x} ${player.z}) rotate(${(-player.yaw * 180) / Math.PI})`}
          opacity={playerAway ? 0.5 : 1}
        >
          <path
            d={`M 0 ${-arrow} L ${arrow * 0.65} ${arrow * 0.7} L 0 ${arrow * 0.35} L ${-arrow * 0.65} ${arrow * 0.7} Z`}
            fill="#ffd34d"
            stroke="#000"
            strokeWidth={1.5 * k}
          />
        </g>
      </svg>
      <div className="raid-map-tools">
        {floors && floors.length > 1 && (
          <Segmented
            stack
            label="Floor"
            value={floor}
            onChange={setFloor}
            options={[...floors.keys()].reverse().map((i) => ({
              id: i,
              label: `${floors[i]!.name}${i === floorAt(floors, player.y) ? ' •' : ''}`,
            }))}
          />
        )}
        <button onClick={() => setNear(!near)}>{near ? 'Whole map' : 'Near me'}</button>
      </div>
    </div>
  );
}

/** The northern edge (least z) of an extraction's outline, to put its name above it. */
export function northOf(p: { points: readonly (readonly [number, number])[] }): number {
  let z = Infinity;
  for (const pt of p.points) z = Math.min(z, pt[1]);
  return z;
}
