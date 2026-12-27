/** The keys that walk, as the engine's client has them. */
const WALKING: ReadonlySet<string> = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight']);

const codeOf = (event: Event): string => ('code' in event && typeof event.code === 'string' ? event.code : '');

/**
 * Keeps the walking keys from the engine while the player can't walk (R25).
 * The engine draws a step before the server has allowed it, so a key held
 * down would make a dog twitch that lies bowled over. Keys that are still
 * down when it gets up walk again by themselves.
 *
 * Returns what to run on every frame.
 *
 * ENGINE-GAP: https://github.com/djcrafter999/herdwise/issues/142. A module can't hold a player's walk, so this catches the keys on the page.
 */
export function holdWalkingKeys(page: EventTarget, isStill: () => boolean, isTyping: (target: EventTarget | null) => boolean): () => void {
  /** The walking keys that are down, the last one pressed at the end. */
  const down = new Set<string>();
  let holding = false;
  /** An event of our own is on its way to the engine. */
  let passing = false;
  const pass = (type: 'keydown' | 'keyup'): void => {
    passing = true;
    for (const code of down) page.dispatchEvent(Object.assign(new Event(type, { cancelable: true }), { code }));
    passing = false;
  };
  const update = (): void => {
    const still = isStill();
    if (still === holding) return;
    holding = still;
    pass(holding ? 'keyup' : 'keydown');
  };

  // In the capture phase, which comes before the engine's own listeners.
  page.addEventListener(
    'keydown',
    (event) => {
      const code = codeOf(event);
      if (passing || !WALKING.has(code) || isTyping(event.target)) return;
      update();
      down.add(code);
      if (!holding) return;
      event.preventDefault();
      event.stopImmediatePropagation();
    },
    true,
  );
  page.addEventListener('keyup', (event) => void (!passing && down.delete(codeOf(event))), true);
  page.addEventListener('blur', () => down.clear());
  return update;
}
