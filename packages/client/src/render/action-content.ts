import type { ActionDef, ItemDb, MedActionDef } from '@mes/shared';
import { loadActions, loadMedActions } from '../content';
import { medActionFor } from './med-actions';

/** The gun actions in content/actions by what they play for (CH-6a), loaded once. */
let actions: Map<string, ActionDef> | null = null;
/** The action for a kind of use and a hold, or null if none is made yet. */
export function actionFor(kind: ActionDef['kind'], hold: ActionDef['hold']): ActionDef | null {
  if (!actions) {
    actions = new Map();
    for (const a of loadActions().values()) actions.set(`${a.kind} ${a.hold}`, a);
  }
  return actions.get(`${kind} ${hold}`) ?? (kind === 'quick' ? actionFor('reload', hold) : null);
}

/** The med actions (CH-6b), loaded once, and each item's, found once. */
let medActions: Map<string, MedActionDef> | null = null;
const medByItem = new Map<string, MedActionDef | null>();
/** The med action an item plays when used (med-actions.ts → medActionFor), or null. */
export function medActionForItem(items: ItemDb, id: string): MedActionDef | null {
  let a = medByItem.get(id);
  if (a !== undefined) return a;
  medActions ??= loadMedActions();
  a = medActionFor(medActions, items, id);
  medByItem.set(id, a);
  return a;
}
