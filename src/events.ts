/**
 * A tiny, dependency-free typed event emitter used for player and generation
 * hooks. Kept deliberately minimal so the core has zero runtime dependencies.
 */

/** A listener for events of payload type `T`. */
export type Listener<T> = (payload: T) => void;

/** Removes a previously registered listener when called. */
export type Unsubscribe = () => void;

/**
 * A typed event emitter where `Events` maps event names to payload types.
 *
 * @typeParam Events - Record mapping each event name to its payload type.
 */
export class EventEmitter<Events extends Record<string, unknown>> {
  private readonly listeners = new Map<keyof Events, Set<Listener<unknown>>>();

  /**
   * Registers a listener for an event.
   *
   * @returns A function that unregisters the listener.
   */
  on<K extends keyof Events>(event: K, listener: Listener<Events[K]>): Unsubscribe {
    let set = this.listeners.get(event);
    if (!set) {
      set = new Set();
      this.listeners.set(event, set);
    }
    set.add(listener as Listener<unknown>);
    return () => this.off(event, listener);
  }

  /** Unregisters a previously registered listener. */
  off<K extends keyof Events>(event: K, listener: Listener<Events[K]>): void {
    this.listeners.get(event)?.delete(listener as Listener<unknown>);
  }

  /** Emits an event to all current listeners. */
  emit<K extends keyof Events>(event: K, payload: Events[K]): void {
    const set = this.listeners.get(event);
    if (!set) {
      return;
    }
    for (const listener of [...set]) {
      (listener as Listener<Events[K]>)(payload);
    }
  }

  /** Removes all listeners, or all listeners for a single event. */
  clear<K extends keyof Events>(event?: K): void {
    if (event === undefined) {
      this.listeners.clear();
    } else {
      this.listeners.delete(event);
    }
  }
}
