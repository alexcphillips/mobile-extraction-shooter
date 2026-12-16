import type { ItemDb, ItemDef } from '@mes/shared';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Toggle } from '../editor/fields';
import { loadClips } from '../content';
import { FIT_KIT, FIT_SLOTS, type FitKit, type FitSlot } from '../render/fit-check';
import { ClipView } from './clip-view';
import { Segmented } from './form';

/*
 * The clips tab (CH-4c): the user's viewer for our body's clips. Pick a clip, a kit and a
 * gun; play, scrub, change the speed, orbit with the mouse. For looking only: clips are
 * made by scripts (scripts/gen-gait.mjs), so there are no keys or numbers to edit here.
 */

const SPEEDS = ['0.25', '0.5', '1', '2'] as const;

/** The worn slot an item goes in, or null. */
function slotOf(def: ItemDef): FitSlot | null {
  if (def.type === 'armor') return def.slot === 'helmet' ? 'helmet' : 'armor';
  if (def.type === 'visor' || def.type === 'headset') return def.type;
  if (def.type === 'container' && (def.slot === 'rig' || def.slot === 'backpack')) return def.slot;
  return null;
}

export function ClipViewer({ items }: { items: ItemDb }) {
  // The upper clips play with their legs clip, so they aren't picked on their own.
  const clips = useMemo(
    () => [...loadClips().keys()].filter((id) => !id.endsWith('-upper')).sort(),
    [],
  );
  const bySlot = useMemo(() => {
    const out = Object.fromEntries(FIT_SLOTS.map((s) => [s, [] as ItemDef[]])) as Record<
      FitSlot,
      ItemDef[]
    >;
    for (const def of items.values()) {
      const slot = slotOf(def);
      if (slot) out[slot].push(def);
    }
    for (const list of Object.values(out)) list.sort((a, b) => a.name.localeCompare(b.name));
    return out;
  }, [items]);
  const guns = useMemo(
    () =>
      [...items.values()]
        .filter((d) => d.type === 'weapon')
        .sort((a, b) => a.name.localeCompare(b.name)),
    [items],
  );

  const [clip, setClip] = useState(clips.includes('walk') ? 'walk' : (clips[0] ?? ''));
  const [kit, setKit] = useState<FitKit>({});
  const [gun, setGun] = useState<string | null>(null);
  const [aimed, setAimed] = useState(false);
  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState<(typeof SPEEDS)[number]>('1');
  const [time, setTime] = useState(0);
  const canvas = useRef<HTMLCanvasElement>(null);
  const view = useRef<ClipView | null>(null);

  useEffect(() => {
    if (!canvas.current) return;
    const v = new ClipView(canvas.current, items);
    view.current = v;
    // The scrubber follows the playing clip, a few times a second (not every frame).
    let shown = 0;
    v.onTime = (t) => {
      if (Math.abs(t - shown) > 0.03 || !v.playing) setTime((shown = t));
    };
    return () => {
      v.dispose();
      view.current = null;
    };
  }, [items]);
  useEffect(() => {
    if (clip) view.current?.set({ clip, kit, gun, aimed });
  }, [clip, kit, gun, aimed, items]);
  useEffect(() => {
    if (!view.current) return;
    view.current.playing = playing;
    view.current.speed = Number(speed);
  }, [playing, speed]);

  // Space plays and pauses, unless typing in a field.
  useEffect(() => {
    const key = (e: KeyboardEvent): void => {
      const el = e.target as HTMLElement;
      if (e.code !== 'Space' || /INPUT|SELECT|TEXTAREA|BUTTON/.test(el.tagName)) return;
      e.preventDefault();
      setPlaying((p) => !p);
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, []);

  const def = loadClips().get(clip);
  const length = def?.length ?? 1;
  const scrub = (t: number): void => {
    setPlaying(false);
    if (view.current) {
      view.current.playing = false;
      view.current.time = t;
    }
    setTime(t);
  };

  return (
    <main className="ie-main ie-clips">
      <div className="ed-row ie-tools">
        <label>
          clip{' '}
          <select value={clip} onChange={(e) => setClip(e.target.value)}>
            {clips.map((id) => (
              <option key={id}>{id}</option>
            ))}
          </select>
        </label>
        <Toggle on={playing} onClick={() => setPlaying(!playing)} title="Space">
          {playing ? 'Pause' : 'Play'}
        </Toggle>
        <input
          className="ie-scrub"
          type="range"
          min={0}
          max={length}
          step={0.001}
          value={time}
          onChange={(e) => scrub(Number(e.target.value))}
          title="Scrub through the clip"
        />
        <span className="ed-note">
          {time.toFixed(2)} / {length.toFixed(2)} s
        </span>
        <Segmented
          value={speed}
          options={SPEEDS}
          labels={{ '0.25': '¼×', '0.5': '½×', '1': '1×', '2': '2×' }}
          onChange={setSpeed}
        />
        {def?.speed ? <span className="ed-note">made for {def.speed} m/s</span> : null}
      </div>
      <div className="ed-row ie-tools">
        <Toggle on={!Object.keys(kit).length} onClick={() => setKit({})}>
          bare
        </Toggle>
        <Toggle
          on={JSON.stringify(kit) === JSON.stringify(FIT_KIT)}
          onClick={() => setKit({ ...FIT_KIT })}
          title="The CH-3 test kit"
        >
          test kit
        </Toggle>
        {FIT_SLOTS.map((slot) => (
          <label key={slot}>
            {slot}{' '}
            <select
              value={kit[slot] ?? ''}
              onChange={(e) => {
                const next = { ...kit };
                if (e.target.value) next[slot] = e.target.value;
                else delete next[slot];
                setKit(next);
              }}
            >
              <option value="">none</option>
              {bySlot[slot].map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </label>
        ))}
        <label>
          gun{' '}
          <select value={gun ?? ''} onChange={(e) => setGun(e.target.value || null)}>
            <option value="">empty hands</option>
            {guns.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </label>
        {gun && (
          <Toggle on={aimed} onClick={() => setAimed(!aimed)} title="Aimed, or at the low ready">
            aimed
          </Toggle>
        )}
      </div>
      {clips.length ? (
        <canvas ref={canvas} className="ie-clip-canvas" />
      ) : (
        <p className="ed-note">No clips yet: content/animations is empty.</p>
      )}
      <div className="ed-note">
        Drag to orbit, scroll to zoom, right-drag to pan. The grid runs under the body at the
        clip&apos;s speed: a planted foot should hold still on it.
      </div>
    </main>
  );
}
