import { expect, test } from 'vitest';
import { holdWalkingKeys } from './keys.ts';

/** A page, with the walking keys that the engine's client believes are held. */
function page() {
  const target = new EventTarget();
  let still = false;
  let typing = false;
  const update = holdWalkingKeys(target, () => still, () => typing);
  const held = new Set<string>();
  let started = 0;
  const code = (event: Event): string => (event as Event & { code: string }).code;
  target.addEventListener('keydown', (event) => {
    held.add(code(event));
    started++;
  });
  target.addEventListener('keyup', (event) => void held.delete(code(event)));
  const key = (type: 'keydown' | 'keyup', name: string): Event => {
    const event = Object.assign(new Event(type, { cancelable: true }), { code: name });
    target.dispatchEvent(event);
    return event;
  };
  return {
    held: () => [...held],
    started: () => started,
    press: (name: string) => key('keydown', name),
    release: (name: string) => key('keyup', name),
    blur: () => target.dispatchEvent(new Event('blur')),
    type: (on: boolean) => void (typing = on),
    /** The dog is bowled over, or gets up; and a frame is drawn. */
    lie(down: boolean) {
      still = down;
      update();
    },
  };
}

test('R25: a key that is held is let go while the dog lies, and walks again when it gets up', () => {
  const p = page();
  p.press('KeyW');
  p.press('ArrowLeft');
  p.lie(true);
  expect(p.held()).toEqual([]);
  // The browser repeats a key that is down.
  const before = p.started();
  expect(p.press('KeyW').defaultPrevented).toBe(true);
  expect(p.started()).toBe(before);
  p.release('KeyW');
  p.press('KeyD');
  expect(p.held()).toEqual([]);
  p.lie(false);
  expect(p.held()).toEqual(['ArrowLeft', 'KeyD']);
  p.release('KeyD');
  p.release('ArrowLeft');
  expect(p.held()).toEqual([]);
});

test('R25: only walking keys are held back, and only while the dog lies', () => {
  const p = page();
  p.press('KeyW');
  expect(p.held()).toEqual(['KeyW']);
  p.release('KeyW');
  p.lie(true);
  p.press('Enter');
  expect(p.held()).toEqual(['Enter']);
  // What is typed in a text field is not a step.
  p.type(true);
  expect(p.press('KeyW').defaultPrevented).toBe(false);
  p.type(false);
  p.lie(false);
  expect(p.started()).toBe(3);
});

test('R25: a key that came up while the page was not looked at does not walk', () => {
  const p = page();
  p.press('KeyW');
  p.lie(true);
  p.blur();
  p.lie(false);
  expect(p.held()).toEqual([]);
});
