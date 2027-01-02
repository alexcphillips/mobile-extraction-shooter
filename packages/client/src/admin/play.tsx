import { useEffect, useMemo, useState, type ReactNode } from 'react';
import type { FactsMaps, RaidFacts, StoredFacts } from '../../../server/src/board-types';
import { mapIds } from '../content';
import { mapPending, overviewMap } from '../ui/map-overview';
import { useFetched } from '../ui/use-fetched';
import { floorAt, groundFloor, mapLayers } from '../ui/map-layers';
import { MapGround } from '../ui/map-tab';
import { ask, hours, percent, plural, useBoard } from './api';
import { Stat } from './bits';
import { fightWords, sumFacts, type PlaySum } from './play-facts';

/*
 * Where players go and how their fights run (docs/features/replays.md → Analytics): each
 * map from above with the time players spent in each part of it and its fights, added up
 * from raids' facts (scripts/raid-facts.mjs reads them off the recordings). The drawing is
 * the game's own map tab, as the Content page's map of deaths.
 */

const PVP = '#ef6b60';
const PVE = '#5aa9e6';
const HEAT = '#f5c542';

async function unpack(base64: string): Promise<RaidFacts> {
  const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  const stream = new Response(bytes).body!.pipeThrough(new DecompressionStream('gzip'));
  return JSON.parse(await new Response(stream).text()) as RaidFacts;
}

interface Loaded {
  map: string;
  raids: { room: string; facts: RaidFacts }[];
  testers: Set<string>;
}

export function PlayPage(): ReactNode {
  const { place } = useBoard();
  const [maps, setMaps] = useState<FactsMaps['maps'] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [withTesters, setWithTesters] = useState(false);
  useEffect(() => {
    let live = true;
    setMaps(null);
    ask<FactsMaps>(`${place}/facts`)
      .then((got) => {
        if (!live) return;
        // Only maps still in the game can be drawn.
        const drawn = got.maps.filter((m) => mapIds().includes(m.map));
        setMaps(drawn);
        setPicked((p) => (p && drawn.some((m) => m.map === p) ? p : (drawn[0]?.map ?? null)));
      })
      .catch((e: unknown) => live && setError(e instanceof Error ? e.message : String(e)));
    return () => {
      live = false;
    };
  }, [place]);
  useEffect(() => {
    if (!picked) return;
    let live = true;
    setLoaded(null);
    ask<StoredFacts>(`${place}/facts/${encodeURIComponent(picked)}`)
      .then(async (got) => {
        const raids = await Promise.all(
          got.raids.map(async (r) => ({ room: r.room, facts: await unpack(r.data) })),
        );
        if (live) setLoaded({ map: picked, raids, testers: new Set(got.testers) });
      })
      .catch((e: unknown) => live && setError(e instanceof Error ? e.message : String(e)));
    return () => {
      live = false;
    };
  }, [place, picked]);
  const sum = useMemo(
    () => loaded && sumFacts(loaded.raids, loaded.testers, withTesters),
    [loaded, withTesters],
  );
  const names = useMemo(() => {
    const all = new Map<string, string>();
    for (const r of loaded?.raids ?? [])
      for (const p of r.facts.players) all.set(p.account, p.name);
    return all;
  }, [loaded]);
  if (error) return <p className="empty">{error}</p>;
  if (!maps) return <p className="empty">Loading…</p>;
  if (!maps.length)
    return (
      <p className="empty">
        No raid’s recording has been read yet. Each deploy reads the raids recorded since the last
        (node scripts/raid-facts.mjs).
      </p>
    );
  return (
    <section className="panel">
      <div className="chips">
        {maps.map((m) => (
          <button
            key={m.map}
            className={m.map === picked ? 'on' : ''}
            onClick={() => setPicked(m.map)}
          >
            {m.map} <small>{m.raids}</small>
          </button>
        ))}
        <button className={withTesters ? 'on' : ''} onClick={() => setWithTesters(!withTesters)}>
          Count testers
        </button>
      </div>
      {!loaded || !sum ? (
        <p className="empty">Loading…</p>
      ) : (
        <PlayMap
          key={loaded.map}
          map={loaded.map}
          sum={sum}
          name={(a) => names.get(a) ?? 'a player'}
        />
      )}
    </section>
  );
}

function PlayMap({
  map: id,
  sum,
  name,
}: {
  map: string;
  sum: PlaySum;
  name: (account: string) => string;
}): ReactNode {
  const { place } = useBoard();
  // fetched the first time it's shown
  const fetched = useFetched();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const map = useMemo(() => overviewMap(id), [id, fetched]);
  const [floor, setFloor] = useState<number | null>(null);
  const [show, setShow] = useState({ heat: true, pvp: true, pve: true });
  if (!map)
    return (
      <p className="muted">
        {mapPending(id) ? 'Loading the map…' : 'This map can’t be drawn here.'}
      </p>
    );
  const on = floor ?? groundFloor(map);
  const layers = mapLayers(map, on);
  const pad = Math.max(layers.w, layers.h) * 0.03;
  const view = {
    x: layers.minX - pad,
    z: layers.minZ - pad,
    w: layers.w + 2 * pad,
    h: layers.h + 2 * pad,
  };
  const dot = Math.max(view.w, view.h) / 220;
  const onFloor = (y: number): boolean => !map.floors?.length || floorAt(map.floors, y) === on;
  const cells = show.heat ? sum.cells.filter((c) => onFloor(c.y)) : [];
  // The busiest cell of the whole map sets the scale, so floors compare.
  const most = Math.log1p(sum.cells.reduce((m, c) => Math.max(m, c.seconds), 0)) || 1;
  const fights = sum.fights.filter((f) => (f.pvp ? show.pvp : show.pve) && onFloor(f.y));
  const f = sum.figures;
  const flip = (k: keyof typeof show): void => setShow({ ...show, [k]: !show[k] });
  return (
    <>
      <div className="stats">
        <Stat name="Raids read" value={sum.raids} />
        <Stat name="Time in raid" value={hours(sum.seconds)} />
        <Stat name="Fights between players" value={f.pvp} />
        <Stat name="Fights with AI" value={f.pve} />
        <Stat
          name="Opening range"
          value={f.range === null ? '–' : `${Math.round(f.range)} m`}
          title="Half the fights began with a shot from nearer than this"
        />
        <Stat
          name="Length"
          value={f.secs === null ? '–' : `${f.secs} s`}
          title="Half the fights were over sooner than this"
        />
        <Stat
          name="First to shoot lived"
          value={percent(f.firstLived, f.decided)}
          title={`Of the ${plural(f.decided, 'fight')} someone died in`}
        />
        <Stat
          name="AI caught unaware"
          value={percent(f.aiUnaware, f.onAi)}
          title={`Of the ${plural(f.onAi, 'fight')} that began with a shot at an AI`}
        />
      </div>
      <div className="map-heat">
        <div className="chips">
          <button className={show.heat ? 'on' : ''} onClick={() => flip('heat')}>
            <span className="dot" style={{ background: HEAT }} /> Where players were
          </button>
          <button className={show.pvp ? 'on' : ''} onClick={() => flip('pvp')}>
            <span className="dot" style={{ background: PVP }} /> Between players{' '}
            <small>{f.pvp}</small>
          </button>
          <button className={show.pve ? 'on' : ''} onClick={() => flip('pve')}>
            <span className="dot" style={{ background: PVE }} /> With AI <small>{f.pve}</small>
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
          aria-label={`${map.name}: where players went and fought`}
        >
          <MapGround layers={layers} />
          {cells.map((c) => (
            <rect
              key={`${c.x},${c.z},${c.y}`}
              x={c.x}
              y={c.z}
              width={c.size}
              height={c.size}
              fill={HEAT}
              fillOpacity={0.25 + 0.6 * (Math.log1p(c.seconds) / most)}
            >
              <title>{`${Math.round(c.seconds)} s here`}</title>
            </rect>
          ))}
          {fights.map((x, i) => (
            <a
              key={i}
              className="play-fight"
              href={`/replay?room=${encodeURIComponent(x.room)}&place=${place}&at=${Math.max(0, x.t - 5)}`}
            >
              <line
                x1={x.x}
                y1={x.z}
                x2={x.tx}
                y2={x.tz}
                stroke={x.pvp ? PVP : PVE}
                strokeWidth={dot / 3}
              />
              <circle cx={x.x} cy={x.z} r={dot} fill={x.pvp ? PVP : PVE} />
              <title>{fightWords(x, name)}</title>
            </a>
          ))}
        </svg>
        <p className="muted market-line">
          Yellow is where players spent their time, brighter for longer. A dot is where a fight’s
          first shot came from, its line to who it was at: point at one for how it went, click it to
          watch it. Only raids whose recording replayed exactly are read.
        </p>
      </div>
    </>
  );
}
