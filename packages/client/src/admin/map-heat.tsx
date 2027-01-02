import { useMemo, useState, type ReactNode } from 'react';
import type { MapPoint, MapStat } from '../../../server/src/board-types';
import { overviewMap } from '../ui/map-overview';
import { useFetched } from '../ui/use-fetched';
import { floorAt, groundFloor, mapLayers } from '../ui/map-layers';
import { MapGround } from '../ui/map-tab';

/*
 * A map from above with where its raids ended: deaths, ways out and players gone missing,
 * and its spawns with how many died early from each. The drawing is the game's own map tab.
 * A death someone dealt shows, under the pointer, a line back to where the blow came from.
 */

const KINDS = [
  { id: 'killed', name: 'Deaths', color: '#ef6b60' },
  { id: 'extracted', name: 'Got out', color: '#35b987' },
  { id: 'mia', name: 'Missing', color: '#9085e9' },
] as const;

/** A point's hover text: how it ended and when, and for a death someone dealt, who from how far. */
function pointTitle(p: MapPoint): string {
  const base = `${KINDS.find((k) => k.id === p.outcome)!.name}, ${Math.round(p.seconds / 60)} min in`;
  if (!p.from) return base;
  const m = Math.round(Math.hypot(p.from[0] - p.x, p.from[1] - p.z));
  return `${base}: ${p.shot ? 'shot' : 'killed'} by ${p.by ?? 'unknown'} from ${m} m`;
}

/** A death this soon counts as early: near a spawn, or walked into straight away. */
export const EARLY_SECONDS = 120;

export function MapHeat({ m }: { m: MapStat }): ReactNode {
  // fetched the first time it's shown
  const fetched = useFetched();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const map = useMemo(() => overviewMap(m.map), [m.map, fetched]);
  const [show, setShow] = useState<Set<string>>(() => new Set(['killed']));
  const [early, setEarly] = useState(false);
  const [floor, setFloor] = useState<number | null>(null);
  if (!map) return <p className="muted">This map can’t be drawn here.</p>;
  const on = floor ?? groundFloor(map);
  const layers = mapLayers(map, on);
  const pad = Math.max(layers.w, layers.h) * 0.03;
  const view = {
    x: layers.minX - pad,
    z: layers.minZ - pad,
    w: layers.w + 2 * pad,
    h: layers.h + 2 * pad,
  };
  const dot = Math.max(view.w, view.h) / 180;
  const onFloor = (p: MapPoint): boolean => !map.floors?.length || floorAt(map.floors, p.y) === on;
  const shown = m.points.filter(
    (p) => show.has(p.outcome) && onFloor(p) && (!early || p.seconds < EARLY_SECONDS),
  );
  const spawns = map.markers.filter((x) => x.type === 'playerSpawn');
  const bySpawn = new Map(m.spawns.map((s) => [s.spawn, s]));
  const toggle = (id: string): void => {
    const next = new Set(show);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setShow(next);
  };
  return (
    <div className="map-heat">
      <div className="chips">
        {KINDS.map((k) => (
          <button key={k.id} className={show.has(k.id) ? 'on' : ''} onClick={() => toggle(k.id)}>
            <span className="dot" style={{ background: k.color }} /> {k.name}{' '}
            <small>{m.points.filter((p) => p.outcome === k.id).length}</small>
          </button>
        ))}
        <button className={early ? 'on' : ''} onClick={() => setEarly(!early)}>
          First {EARLY_SECONDS / 60} minutes only
        </button>
        {map.floors &&
          map.floors.length > 1 &&
          [...map.floors.keys()].reverse().map((i) => (
            <button key={`f${i}`} className={i === on ? 'on' : ''} onClick={() => setFloor(i)}>
              {map.floors![i]!.name}
            </button>
          ))}
      </div>
      <svg
        className="map-heat-svg"
        viewBox={`${view.x} ${view.z} ${view.w} ${view.h}`}
        preserveAspectRatio="xMidYMid meet"
        role="img"
        aria-label={`${map.name}: where raids ended`}
      >
        <MapGround layers={layers} />
        {shown.map((p, i) => (
          <g key={i} className="map-heat-point">
            {p.from && (
              <line
                x1={p.x}
                y1={p.z}
                x2={p.from[0]}
                y2={p.from[1]}
                stroke="#f2efe6"
                strokeWidth={dot / 3}
              />
            )}
            <circle
              cx={p.x}
              cy={p.z}
              r={dot}
              fill={KINDS.find((k) => k.id === p.outcome)!.color}
              fillOpacity={0.55}
            >
              <title>{pointTitle(p)}</title>
            </circle>
          </g>
        ))}
        {spawns.map((s) => {
          const st = bySpawn.get(s.id);
          return (
            <g key={s.id}>
              <rect
                x={s.x - dot * 1.4}
                y={s.z - dot * 1.4}
                width={dot * 2.8}
                height={dot * 2.8}
                fill="none"
                stroke="#f2efe6"
                strokeWidth={dot / 3}
              />
              {st && st.early > 0 && (
                <text
                  x={s.x}
                  y={s.z - dot * 2.4}
                  fontSize={dot * 3}
                  fill="#ef6b60"
                  fontWeight={700}
                  textAnchor="middle"
                  stroke="rgb(0 0 0 / 0.75)"
                  strokeWidth={dot / 2}
                  paintOrder="stroke"
                >
                  {st.early}
                </text>
              )}
              <title>{`Spawn ${s.id}: ${st?.raids ?? 0} raids, ${st?.early ?? 0} early deaths`}</title>
            </g>
          );
        })}
      </svg>
      <p className="muted market-line">
        Squares are spawns; red numbers are deaths in a raid’s first {EARLY_SECONDS / 60} minutes
        from that spawn. Point at a death for a line back to where the killing blow came from. Raids
        from before this was recorded aren’t on the map.
      </p>
    </div>
  );
}
