import type { Character, OptionalKeys } from './state';

/**
 * Clears an optional field of a character, keeping its shape (see CHARACTER_OPTIONAL in
 * state.ts): deleting one gives the character a hidden class of its own. In a module of its
 * own, with types only, so the sim's modules that clear fields don't import state.ts's code
 * (health.ts doing so made an import cycle).
 */
export function unset(c: Character, key: OptionalKeys<Character>): void {
  (c as unknown as Record<string, unknown>)[key] = undefined;
}
