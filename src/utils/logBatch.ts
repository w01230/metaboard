/** Bounded, ordered log buffer. Factories run at receipt time, never while paused. */
export function createLogBatch<T>(limit: number, commit: (items: T[]) => void, unread: (count: number) => void) {
  let items: T[] = [];
  let start = 0;
  let unreadCount = 0;
  let timer: ReturnType<typeof setTimeout> | null = null;

  const discard = () => {
    if (timer !== null) clearTimeout(timer);
    timer = null;
    items = [];
    start = 0;
    unreadCount = 0;
  };
  const flush = () => {
    if (timer !== null) clearTimeout(timer);
    timer = null;
    const batch = start ? items.slice(start).concat(items.slice(0, start)) : items;
    const count = unreadCount;
    items = [];
    start = 0;
    unreadCount = 0;
    if (batch.length) commit(batch);
    if (count) unread(count);
  };
  return {
    push(paused: boolean, create: () => T) {
      if (paused) {
        unreadCount++;
      } else {
        const item = create();
        if (items.length < limit) items.push(item);
        else {
          items[start] = item;
          start = (start + 1) % limit;
        }
      }
      if (timer === null) timer = setTimeout(flush, 100);
    },
    clearUnread() {
      unreadCount = 0;
      if (!items.length && timer !== null) {
        clearTimeout(timer);
        timer = null;
      }
    },
    flush,
    discard,
  };
}
