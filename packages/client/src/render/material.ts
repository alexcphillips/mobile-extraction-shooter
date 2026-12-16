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
/** No flashes, ever: the studio light's (portraits, the item editor). */
const noFlashes = { ...flashUniforms, uFlashCount: { value: 0 } };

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
      float bakeOf = vColor.a;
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
  vUndark = 1.0 / max( flashDark, 0.1 );`;

/**
 * Adds the flashes to a shader being compiled: the world place of each vertex, and in the
 * fragment shader each flash's light on the face (its normal from the screen-space slopes
 * of its position, so flat and needing no normals: the merged map has none), falling off to
 * nothing at its reach. Every material gets the same code, so they share programs; studio
 * ones are bound to a count that stays 0. Call after the material's own vertex replacements
 * of color_vertex, so vUndark sees the bake.
 */
export function addFlash(shader: THREE.WebGLProgramParametersWithUniforms, studio: boolean) {
  Object.assign(shader.uniforms, studio ? noFlashes : flashUniforms);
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
      varying vec3 vFlashPos;
      varying float vUndark;`,
    )
    .replace(
      '#include <opaque_fragment>',
      `if ( uFlashCount > 0 ) {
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
          float wall = mix( low, high, up ) * uFlash[ i ].w + 0.2;
          if ( flat2 > wall * wall ) continue;
          float fall = max( 0.0, 1.0 - r2 / ( uFlash[ i ].w * uFlash[ i ].w ) );
          // wrapped a little, so a face side-on to the flash still catches some
          float facing = 0.25 + 0.75 * max( 0.0, dot( flashN, d * inversesqrt( r2 + 1e-4 ) ) );
          flashLit += uFlashColor[ i ] * fall * fall * facing;
        }
        outgoingLight += diffuseColor.rgb * vUndark / max( diffuse.r, 0.1 ) * flashLit;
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

function lightUniforms(l: Light): LightUniforms {
  const u = {
    uSunDir: { value: new THREE.Vector3() },
    uSunColor: { value: new THREE.Color() },
    uSkyColor: { value: new THREE.Color() },
  };
  setLightUniforms(u, l);
  return u;
}

function setLightUniforms(u: LightUniforms, l: Light): void {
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

/** Adds a light's uniforms to a shader being compiled, with their declarations. */
export function addLight(shader: THREE.WebGLProgramParametersWithUniforms, studio = false) {
  Object.assign(shader.uniforms, studio ? studioLight : sceneLight);
  shader.vertexShader = shader.vertexShader.replace(
    '#include <common>',
    `#include <common>\n${LIGHT_HEAD}`,
  );
  addFlash(shader, studio);
}

/**
 * Unlit vertex colors shaded per face on the GPU from the world-space normal, with the
 * same formula as shade.ts. For instanced or moving geometry, whose baked shading would
 * go wrong as it turns. `key` adds the key light (shadeGlsl): for item models only.
 * `studio` lights it by the studio light instead of the scene's (item portraits).
 */
export function shadedMaterial(
  opts: { key?: boolean; studio?: boolean; world?: boolean } = {},
): THREE.MeshBasicMaterial {
  const m = new THREE.MeshBasicMaterial({ vertexColors: true });
  if (opts.world) m.defines = { WORLD_BAKE: '' };
  m.onBeforeCompile = (shader) => {
    addLight(shader, opts.studio === true);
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
export function itemMaterial(opts: { studio?: boolean } = {}): THREE.MeshBasicMaterial {
  return shadedMaterial({ key: true, ...opts });
}
