import { FLASHLIGHT } from '@mes/shared';
import * as THREE from 'three';
import { STUDIO_LIGHT, UP, WRAP, type Light } from './shade';

/**
 * Unlit vertex colors, for geometry with its shading baked in. `world`: the raid's map,
 * whose geometry carries the bake (a `bake` attribute, light-bake.ts) and is lit by flashes.
 * `packed`: the merged chunks' colors as 4 bytes (map.ts → packColors), sRGB-encoded so the
 * dark shades keep their steps, the bake in the fourth.
 */
export function bakedMaterial(
  opts: { world?: boolean; packed?: boolean } = {},
): THREE.MeshBasicMaterial {
  const m = new THREE.MeshBasicMaterial({ vertexColors: true });
  if (opts.world) {
    m.defines = opts.packed ? { WORLD_BAKE: '', PACKED_BAKE: '' } : { WORLD_BAKE: '' };
    m.onBeforeCompile = (shader) => {
      addFlash(shader, false);
      shader.vertexShader = shader.vertexShader.replace(
        '#include <color_vertex>',
        `#include <color_vertex>\n${UNDARK_GLSL}`,
      );
    };
  }
  return m;
}

// ---- flashes (LT-4) ------------------------------------------------------------------

/** The most a flash lifts a face to, as a share of its color in open daylight. */
const FLASH_OVER = 1.15;
/** How many flashes light the world at once: fixed, so shaders never recompile. */
export const FLASH_SLOTS = 4;
/**
 * The directions round a flash its walls are found in (render/flashes.ts): two rings per
 * slot, rows of uFlashRing (at the flash's height, then up under its ceiling), each texel how
 * far the light gets that way as a share of its reach.
 */
export const FLASH_RING = 128;

const ring = new THREE.DataTexture(
  new Uint8Array(FLASH_RING * FLASH_SLOTS * 2).fill(255),
  FLASH_RING,
  FLASH_SLOTS * 2,
  THREE.RedFormat,
  THREE.UnsignedByteType,
);
ring.wrapS = THREE.RepeatWrapping;
ring.magFilter = ring.minFilter = THREE.LinearFilter;
ring.generateMipmaps = false;
ring.needsUpdate = true;

/**
 * The flashes lighting the world this frame (render/flashes.ts sets them): each one's
 * place and reach in meters (x, y, z, reach), its color times its strength, and how many
 * are on. Shared by every material, as the scene light is.
 */
export const flashUniforms = {
  uFlash: { value: Array.from({ length: FLASH_SLOTS }, () => new THREE.Vector4()) },
  uFlashColor: { value: Array.from({ length: FLASH_SLOTS }, () => new THREE.Color(0, 0, 0)) },
  /**
   * Each one's floor and ceiling (y), so it doesn't light the storey above or below, and the
   * heights of its two rings.
   */
  uFlashSpan: { value: Array.from({ length: FLASH_SLOTS }, () => new THREE.Vector4()) },
  uFlashRing: { value: ring },
  uFlashCount: { value: 0 },
};

// ---- flashlights (render/flashlights.ts) ----------------------------------------------

/** How many flashlights light the world at once, yours (always slot 0) included. */
export const BEAM_SLOTS = 4;
/** Rays across the square each other light's walls are found in, and half its angle. */
export const BEAM_MAP = 24;
export const BEAM_SPREAD = FLASHLIGHT.cone + 0.08;

const beamMap = new THREE.DataTexture(
  new Uint8Array(BEAM_MAP * BEAM_MAP * BEAM_SLOTS).fill(255),
  BEAM_MAP,
  BEAM_MAP * BEAM_SLOTS,
  THREE.RedFormat,
  THREE.UnsignedByteType,
);
beamMap.magFilter = beamMap.minFilter = THREE.LinearFilter;
beamMap.generateMipmaps = false;
beamMap.needsUpdate = true;

const vectors = () => ({ value: Array.from({ length: BEAM_SLOTS }, () => new THREE.Vector3()) });
/**
 * The flashlights lighting the world this frame: each lens and whether it's on (w), which
 * way it shines, and the rays its walls were found by (where from, forward, right, up; how
 * far each got in uBeamMap, a square a slot).
 */
export const beamUniforms = {
  uBeam: { value: Array.from({ length: BEAM_SLOTS }, () => new THREE.Vector4()) },
  uBeamDir: vectors(),
  uBeamFrom: vectors(),
  uBeamF: vectors(),
  uBeamR: vectors(),
  uBeamU: vectors(),
  uBeamMap: { value: beamMap },
  uBeamCount: { value: 0 },
  /** The first slot that lights this material: 1 for the gun in your hands, 0 for the rest. */
  uBeamFirst: { value: 0 },
};
const inHandBeams = { ...beamUniforms, uBeamFirst: { value: 1 } };

/** No flashes or flashlights, ever: the studio light's (portraits, the item editor). */
const noFlashes = {
  ...flashUniforms,
  ...beamUniforms,
  uFlashCount: { value: 0 },
  uBeamCount: { value: 0 },
};

/** Light from the flashlights on a face at vFlashPos, its normal flashN, added to flashLit. */
const BEAM_GLSL = `
  for ( int i = 0; i < ${BEAM_SLOTS}; i++ ) {
    if ( i < uBeamFirst ) continue;
    if ( i >= uBeamCount ) break;
    if ( uBeam[ i ].w == 0.0 ) continue;
    vec3 v = vFlashPos - uBeam[ i ].xyz;
    float r2 = dot( v, v );
    float r = sqrt( r2 );
    float c = dot( v, uBeamDir[ i ] ) / max( r, 1e-3 );
    if ( r > ${FLASHLIGHT.reach.toFixed(1)} || c < ${Math.cos(FLASHLIGHT.cone).toFixed(5)} ) continue;
    float toward = - dot( flashN, v ) / max( r, 1e-3 );
    if ( toward <= 0.0 ) continue;
    float open = 1.0;
    if ( i > 0 ) {
      // walled off: past where the nearest rays stopped, softened between them
      vec3 m = vFlashPos - uBeamFrom[ i ];
      float z = max( dot( m, uBeamF[ i ] ), 1e-3 ) * ${Math.tan(BEAM_SPREAD).toFixed(5)};
      vec2 at = vec2( dot( m, uBeamR[ i ] ), dot( m, uBeamU[ i ] ) ) / z * 0.5 + 0.5;
      at = clamp( at, ${(0.5 / BEAM_MAP).toFixed(5)}, ${(1 - 0.5 / BEAM_MAP).toFixed(5)} );
      float far = texture2D( uBeamMap, vec2( at.x, ( at.y + float( i ) ) / ${BEAM_SLOTS}.0 ) ).r * ${FLASHLIGHT.reach.toFixed(1)};
      open = 1.0 - smoothstep( far + 0.25, far + 0.6, length( m ) );
      if ( open <= 0.0 ) continue;
    }
    // a bright middle in a wide dim spill
    float spill = smoothstep( ${Math.cos(FLASHLIGHT.cone).toFixed(5)}, ${Math.cos(FLASHLIGHT.cone * 0.8).toFixed(5)}, c );
    float middle = smoothstep( ${Math.cos(FLASHLIGHT.middle * 1.7).toFixed(5)}, ${Math.cos(FLASHLIGHT.middle * 0.6).toFixed(5)}, c );
    float fade = 1.0 - r2 / ${(FLASHLIGHT.reach * FLASHLIGHT.reach).toFixed(1)};
    float fall = fade * fade / ( 1.0 + r2 / 220.0 );
    // eased in from edge-on, where the slope's rounding would speckle a face level with it
    float facing = ( 0.45 + 0.55 * toward ) * smoothstep( 0.01, 0.08, toward );
    flashLit += vec3( 1.0, 0.97, 0.9 ) * ( ( 0.45 * spill + 1.1 * middle ) * fall * facing * open );
  }`;

/**
 * How much darker than unbaked a vertex is drawn, undone for a flash's light: a flash lights
 * a dark room's walls as brightly as a sunlit room's, by their own colors. The bake's
 * attribute (WORLD_BAKE) is applied to the color here too, and an instanced prop's bake is its
 * instance color. A material's own color is a character's or the gun's darkness
 * (StandingLight), undone in the fragment shader.
 */
const UNDARK_GLSL = `
  float flashDark = 1.0;
  #ifdef WORLD_BAKE
    #ifdef PACKED_BAKE
      // the square root of the light, so dark rooms keep their steps (light-bake.ts)
      float bakeOf = vColor.a * vColor.a;
      vColor.a = 1.0;
      vColor.rgb = mix( vColor.rgb * 0.0773993808,
        pow( vColor.rgb * 0.9478672986 + 0.0521327014, vec3( 2.4 ) ),
        step( vec3( 0.04045 ), vColor.rgb ) );
    #else
      float bakeOf = bake;
    #endif
    vColor.rgb *= bakeOf;
    flashDark *= bakeOf;
  #endif
  #ifdef USE_INSTANCING_COLOR
    flashDark *= instanceColor.r;
  #endif
  vUndark = 1.0 / max( flashDark, 0.02 );`;

/**
 * Adds the flashes to a shader being compiled: the world place of each vertex, and in the
 * fragment shader each flash's light on the face (its normal from the screen-space slopes
 * of its position, so flat and needing no normals: the merged map has none), falling off to
 * nothing at its reach. Every material gets the same code, so they share programs; studio
 * ones are bound to a count that stays 0. Call after the material's own vertex replacements
 * of color_vertex, so vUndark sees the bake.
 */
export function addFlash(
  shader: THREE.WebGLProgramParametersWithUniforms,
  studio: boolean,
  inHand = false,
) {
  Object.assign(shader.uniforms, studio ? noFlashes : flashUniforms);
  if (!studio) Object.assign(shader.uniforms, inHand ? inHandBeams : beamUniforms);
  shader.vertexShader = shader.vertexShader
    .replace(
      '#include <common>',
      `#include <common>
      varying vec3 vFlashPos;
      varying float vUndark;
      #if defined( WORLD_BAKE ) && ! defined( PACKED_BAKE )
        attribute float bake;
      #endif`,
    )
    // before color_vertex, where the materials set it: their text goes in after the include
    .replace(
      '#include <uv_vertex>',
      `#include <uv_vertex>
      vUndark = 1.0;`,
    )
    .replace(
      '#include <fog_vertex>',
      `#include <fog_vertex>
      vec4 flashAt = vec4( transformed, 1.0 );
      #ifdef USE_INSTANCING
        flashAt = instanceMatrix * flashAt;
      #endif
      vFlashPos = ( modelMatrix * flashAt ).xyz;`,
    );
  shader.fragmentShader = shader.fragmentShader
    .replace(
      '#include <common>',
      `#include <common>
      uniform vec4 uFlash[ ${FLASH_SLOTS} ];
      uniform vec3 uFlashColor[ ${FLASH_SLOTS} ];
      uniform vec4 uFlashSpan[ ${FLASH_SLOTS} ];
      uniform sampler2D uFlashRing;
      uniform int uFlashCount;
      uniform vec4 uBeam[ ${BEAM_SLOTS} ];
      uniform vec3 uBeamDir[ ${BEAM_SLOTS} ];
      uniform vec3 uBeamFrom[ ${BEAM_SLOTS} ];
      uniform vec3 uBeamF[ ${BEAM_SLOTS} ];
      uniform vec3 uBeamR[ ${BEAM_SLOTS} ];
      uniform vec3 uBeamU[ ${BEAM_SLOTS} ];
      uniform sampler2D uBeamMap;
      uniform int uBeamCount;
      uniform int uBeamFirst;
      varying vec3 vFlashPos;
      varying float vUndark;`,
    )
    .replace(
      '#include <opaque_fragment>',
      `if ( uFlashCount > 0 || uBeamCount > uBeamFirst ) {
        vec3 flashN = normalize( cross( dFdx( vFlashPos ), dFdy( vFlashPos ) ) );
        vec3 flashLit = vec3( 0.0 );
        for ( int i = 0; i < ${FLASH_SLOTS}; i++ ) {
          if ( i >= uFlashCount ) break;
          vec3 d = uFlash[ i ].xyz - vFlashPos;
          // out of reach, or past its floor or ceiling: the cheap tests first, so most of the
          // screen never reads the rings
          float r2 = dot( d, d );
          if ( r2 > uFlash[ i ].w * uFlash[ i ].w ) continue;
          if ( vFlashPos.y < uFlashSpan[ i ].x || vFlashPos.y > uFlashSpan[ i ].y ) continue;
          // walled off: past the wall in its direction
          float flat2 = dot( d.xz, d.xz );
          float ringU = fract( atan( -d.z, -d.x ) / 6.2831853 ) + ${(0.5 / FLASH_RING).toFixed(6)};
          float low = texture2D( uFlashRing, vec2( ringU, ( float( i ) * 2.0 + 0.5 ) / ${FLASH_SLOTS * 2}.0 ) ).r;
          float high = texture2D( uFlashRing, vec2( ringU, ( float( i ) * 2.0 + 1.5 ) / ${FLASH_SLOTS * 2}.0 ) ).r;
          // the ring nearer the pixel's height: a shelf shades the floor, not the ceiling
          float up = clamp( ( vFlashPos.y - uFlashSpan[ i ].z ) / max( uFlashSpan[ i ].w - uFlashSpan[ i ].z, 0.01 ), 0.0, 1.0 );
          // a little past it, so the wall itself is lit, but not a face turned away from the
          // flash: that's the wall's far side, in the next room
          float toward = dot( flashN, d );
          float wall = mix( low, high, up ) * uFlash[ i ].w + ( toward > 0.0 ? 0.2 : 0.0 );
          if ( flat2 > wall * wall ) continue;
          float fall = max( 0.0, 1.0 - r2 / ( uFlash[ i ].w * uFlash[ i ].w ) );
          // wrapped a little, so a face side-on to the flash still catches some
          float facing = 0.25 + 0.75 * max( 0.0, toward * inversesqrt( r2 + 1e-4 ) );
          flashLit += uFlashColor[ i ] * fall * fall * facing;
        }
        ${BEAM_GLSL}
        // Lifted toward the face's own color in daylight (the bake and darkness undone), and
        // only a little past it: a shot shows a dark room, it doesn't white it out.
        vec3 flashDay = diffuseColor.rgb * vUndark / max( diffuse.r, 0.02 );
        outgoingLight = max( outgoingLight, min( outgoingLight + flashDay * flashLit, flashDay * ${FLASH_OVER.toFixed(2)} ) );
      }
      #include <opaque_fragment>`,
    );
}

/** A light as shader uniforms. Materials share one, so setting it relights them all. */
export interface LightUniforms {
  uSunDir: { value: THREE.Vector3 };
  uSunColor: { value: THREE.Color };
  uSkyColor: { value: THREE.Color };
}

export function lightUniforms(l: Light): LightUniforms {
  const u = {
    uSunDir: { value: new THREE.Vector3() },
    uSunColor: { value: new THREE.Color() },
    uSkyColor: { value: new THREE.Color() },
  };
  setLightUniforms(u, l);
  return u;
}

export function setLightUniforms(u: LightUniforms, l: Light): void {
  u.uSunDir.value.set(...l.dir);
  u.uSunColor.value.setRGB(...l.sun, THREE.LinearSRGBColorSpace);
  u.uSkyColor.value.setRGB(...l.sky, THREE.LinearSRGBColorSpace);
}

/**
 * The scene's light: the map's sun and sky, for everything drawn in the raid and the map
 * editor. Set once per map (setSceneLight), never per frame.
 */
const sceneLight = lightUniforms(STUDIO_LIGHT);
/** The studio light: item portraits and the item editor, the same on every map. */
const studioLight = lightUniforms(STUDIO_LIGHT);

/** Lights everything drawn with the scene light by `l` (the map being played or edited). */
export function setSceneLight(l: Light): void {
  setLightUniforms(sceneLight, l);
}

/** The uniform declarations shadeGlsl needs, for the vertex shader's head. */
export const LIGHT_HEAD = 'uniform vec3 uSunDir;\nuniform vec3 uSunColor;\nuniform vec3 uSkyColor;';

/**
 * GLSL for shade.ts's formula, multiplying vColor by the shade of world-space normal
 * `shadeN`. With `key`, item models and characters also get the key light: faces turned to
 * the camera's left are up to 8% brighter and those turned right up to 8% darker, so
 * facets that only differ left to right still read (the look target in design/overview.md
 * → Characters). It follows the camera, so it reads the same from every side. Maps don't
 * get it.
 */
export function shadeGlsl(key: boolean): string {
  const f = (n: number) => n.toFixed(4);
  const base =
    `uSkyColor * ( 1.0 + ${f(UP)} * shadeN.y ) + uSunColor * ` +
    `max( 0.0, dot( shadeN, uSunDir ) + ${f(WRAP)} ) / ${f(1 + WRAP)}`;
  if (!key) return `vColor.rgb *= ${base};`;
  return `vColor.rgb *= ${base} - 0.08 * normalize( mat3( viewMatrix ) * shadeN ).x;`;
}

/**
 * The character light (CS-1): how characters and what they wear are shaded, by the map's
 * own sun and sky but harder than the world, toward the look target's light and dark
 * (docs/reference/character-target.png). Value contrast is what reads at a fight's range.
 */
export const CHARACTER_LIGHT = {
  /**
   * The sun's light comes in over this band of n·L rather than as a plain ramp, so faces
   * split into lit and shaded planes, as the look target's are: soft two-tone, not a cartoon.
   */
  band: [-0.15, 0.45] as const,
  /** How much brighter the sky makes a top than a bottom: more than the world's UP. */
  up: 0.3,
  /**
   * The sun's light, warmed and raised, and the sky's, cooled and lowered, per channel: more
   * sun for less sky, as a map's strength trades them, so the lit side stays about as bright.
   */
  warm: [1.3, 1.19, 1.03] as const,
  cool: [0.86, 0.9, 0.96] as const,
  /** The rim: faces turned edge-on to the camera brightened by up to this share of their color. */
  rim: 1.4,
  /** How tight the rim is to the outline (a higher power, a thinner rim). */
  rimPower: 3,
  /** The rim's floor, added in the sun's color, so dark gear still shows an edge. */
  rimLift: 0.07,
  /**
   * The camera's key: faces turned toward the camera's upper left brighter, those turned
   * away darker, by up to this much. It follows the camera, so a body's planes read even
   * when the sun is behind it (its front all in shade), as the look target is lit.
   */
  key: 0.3,
  /** Where the key comes from, in view space (x right, y up, z toward the camera). */
  keyDir: [-0.55, 0.45, 0.7] as const,
  /** The key's middle: a face this far turned to it is neither brightened nor darkened. */
  keyMid: 0.35,
  /**
   * The most the key takes from a face turned away from it (a share of `key`'s reach): it
   * lights, it never blacks out. Without it, a figure turned with its front away from the
   * sun and the key (dragging the lobby's, or a raider with the sun behind) went near black.
   */
  keyFloor: -0.1,
  /**
   * The shade is spread round `pivot` by this power before it's applied: shading multiplies
   * linear color, so without it a shade of 0.5 looks only a quarter darker on screen. Round a
   * pivot, not from 1, so lit faces brighten as shaded ones darken and a body's overall
   * brightness holds (no body darker than the world's would draw it: customization.md).
   */
  gamma: 1.5,
  pivot: 0.35,
  /** The brightest a face is lit, so a lit olive doesn't go lime. */
  max: 1.25,
};

/**
 * GLSL for the character light, multiplying vColor; `shadeN` is the world-space normal and
 * `mvPosition` the view-space position (both set where it's spliced in, after fog_vertex).
 * Keep every pow's base above zero: pow(0, y) is undefined in GLSL.
 */
export function characterShadeGlsl(): string {
  const L = CHARACTER_LIGHT;
  const f = (n: number) => n.toFixed(4);
  const v3 = (c: readonly number[]) => `vec3( ${c.map(f).join(', ')} )`;
  return `
    vec3 viewN = normalize( mat3( viewMatrix ) * shadeN );
    vec3 charShade = uSkyColor * ${v3(L.cool)} * ( 1.0 + ${f(L.up)} * shadeN.y )
      + uSunColor * ${v3(L.warm)} * smoothstep( ${f(L.band[0])}, ${f(L.band[1])}, dot( shadeN, uSunDir ) )
      + ${f(L.key)} * max( dot( viewN, normalize( ${v3(L.keyDir)} ) ) - ${f(L.keyMid)}, ${f(L.keyFloor)} );
    charShade = min( ${f(L.pivot)} * pow( max( charShade, vec3( 1e-4 ) ) / ${f(L.pivot)}, vec3( ${f(L.gamma)} ) ), vec3( ${f(L.max)} ) );
    float rim = pow( max( 1.0 - clamp( dot( viewN, normalize( -mvPosition.xyz ) ), 0.0, 1.0 ), 1e-4 ), ${f(L.rimPower)} );
    vColor.rgb = vColor.rgb * charShade * ( 1.0 + ${f(L.rim)} * rim ) + ${f(L.rimLift)} * rim * uSunColor;`;
}

/**
 * Adds a light's uniforms to a shader being compiled, with their declarations: the scene's,
 * the studio's, or a light of the material's own (`own`, which only it follows).
 */
export function addLight(
  shader: THREE.WebGLProgramParametersWithUniforms,
  studio = false,
  own?: LightUniforms,
  inHand = false,
) {
  Object.assign(shader.uniforms, own ?? (studio ? studioLight : sceneLight));
  shader.vertexShader = shader.vertexShader.replace(
    '#include <common>',
    `#include <common>\n${LIGHT_HEAD}`,
  );
  addFlash(shader, studio, inHand);
}

/**
 * Unlit vertex colors shaded per face on the GPU from the world-space normal, with the
 * same formula as shade.ts. For instanced or moving geometry, whose baked shading would
 * go wrong as it turns. `key` adds the key light (shadeGlsl): for item models only.
 * `studio` lights it by the studio light instead of the scene's (item portraits). `inHand`
 * leaves your own flashlight off it: the gun it's on, seen from behind.
 */
export function shadedMaterial(
  opts: { key?: boolean; studio?: boolean; world?: boolean; inHand?: boolean } = {},
): THREE.MeshBasicMaterial {
  const m = new THREE.MeshBasicMaterial({ vertexColors: true });
  if (opts.world) m.defines = { WORLD_BAKE: '' };
  m.onBeforeCompile = (shader) => {
    addLight(shader, opts.studio === true, undefined, opts.inHand === true);
    shader.vertexShader = shader.vertexShader.replace(
      '#include <color_vertex>',
      `#include <color_vertex>
      vec3 shadeN = normal;
      #ifdef USE_INSTANCING
        shadeN = mat3( instanceMatrix ) * shadeN;
      #endif
      shadeN = normalize( mat3( modelMatrix ) * shadeN );
      ${shadeGlsl(opts.key === true)}
      ${UNDARK_GLSL}`,
    );
  };
  // The light is in uniforms, so scene and studio share one program.
  if (opts.key) m.customProgramCacheKey = () => 'shaded-key';
  return m;
}

/** shadedMaterial for item models: guns in hand, items on the ground, the editor. */
export function itemMaterial(
  opts: { studio?: boolean; inHand?: boolean } = {},
): THREE.MeshBasicMaterial {
  return shadedMaterial({ key: true, ...opts });
}
