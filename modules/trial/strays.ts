import { centre, distance, type Vector } from '../flock/think.ts';

/** The numbers of R18, in tiles and seconds. */
export interface StrayRule {
  readonly distance: number;
  readonly seconds: number;
  readonly back: number;
  readonly gap: number;
}

/** What is known of one animal's straying. */
export interface Astray {
  /** The second it was first seen away from the flock, or null while it is not. */
  since: number | null;
  /** It has been counted, and has not been back since. */
  counted: boolean;
}

/** The largest group of animals joined by gaps of `gap` tiles or less. Of two as large, the one that comes first. */
export function largestGroup(animals: readonly Vector[], gap: number): readonly Vector[] {
  const left = new Set(animals);
  let largest: Vector[] = [];
  for (const first of animals) {
    if (!left.delete(first)) continue;
    const group = [first];
    // The group grows while it is walked through.
    for (const member of group)
      for (const other of left) {
        if (distance(member, other) > gap) continue;
        left.delete(other);
        group.push(other);
      }
    if (group.length > largest.length) largest = group;
  }
  return largest;
}

/**
 * R18, looked at once a second: which animals become strays now. An animal
 * counts once it has been away for long enough without a break, and again
 * only after it has been back near the middle of the largest group.
 */
export function newStrays<Id>(
  animals: ReadonlyMap<Id, Vector>,
  known: Map<Id, Astray>,
  second: number,
  rule: StrayRule,
): Id[] {
  const middle = centre(largestGroup([...animals.values()], rule.gap));
  if (middle === null) return [];
  const strays: Id[] = [];
  for (const [id, at] of animals) {
    const away = distance(at, middle);
    const state = known.get(id) ?? { since: null, counted: false };
    known.set(id, state);
    if (away <= rule.back) state.counted = false;
    if (away <= rule.distance) state.since = null;
    else state.since ??= second;
    if (state.since === null || state.counted || second - state.since < rule.seconds) continue;
    state.counted = true;
    strays.push(id);
  }
  return strays;
}
