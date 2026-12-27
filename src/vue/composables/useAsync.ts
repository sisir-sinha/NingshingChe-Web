import { onServerPrefetch, ref, shallowRef, watch, type Ref } from 'vue';
import { ApiError, type Loaded } from '../api';

/**
 * One loading/error/data triple for every page, so a failure always looks the
 * same and never leaves a blank screen.
 *
 * On the server the same promise is awaited through `onServerPrefetch`, which is
 * what lets the page arrive fully rendered instead of as a skeleton with a
 * fetch to do. The client then hydrates from the responses the server recorded.
 */
export function useAsync<T>(loader: () => Promise<T>, watchSource?: Ref<unknown>[]) {
  const data = shallowRef<T | null>(null);
  const error = ref<string>('');
  const status = ref<'idle' | 'loading' | 'ready' | 'error'>('idle');

  async function run(): Promise<void> {
    status.value = 'loading';
    error.value = '';
    try {
      const pending = loader() as Loaded<T>;
      // A hydrating page has its answer already: set it before the first render,
      // so the client's markup matches the server's instead of flashing a
      // skeleton over finished content.
      if (pending.immediate) {
        data.value = pending.immediate.value;
        status.value = 'ready';
        return;
      }
      data.value = await pending;
      status.value = 'ready';
    } catch (failure) {
      error.value = failure instanceof ApiError ? failure.message : 'Something went wrong. Please try again.';
      status.value = 'error';
    }
  }

  const first = run();
  for (const source of watchSource ?? []) watch(source, () => void run());

  if (import.meta.env.SSR) onServerPrefetch(() => first.catch(() => undefined));

  return { data, error, status, reload: run };
}
