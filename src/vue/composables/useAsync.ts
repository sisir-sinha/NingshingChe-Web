import { ref, shallowRef, watch, type Ref } from 'vue';
import { ApiError } from '../api';

/**
 * One loading/error/data triple for every page, so a failure always looks the
 * same and never leaves a blank screen.
 */
export function useAsync<T>(loader: () => Promise<T>, watchSource?: Ref<unknown>[]) {
  const data = shallowRef<T | null>(null);
  const error = ref<string>('');
  const status = ref<'idle' | 'loading' | 'ready' | 'error'>('idle');

  async function run(): Promise<void> {
    status.value = 'loading';
    error.value = '';
    try {
      data.value = await loader();
      status.value = 'ready';
    } catch (failure) {
      error.value = failure instanceof ApiError ? failure.message : 'Something went wrong. Please try again.';
      status.value = 'error';
    }
  }

  void run();
  for (const source of watchSource ?? []) watch(source, () => void run());

  return { data, error, status, reload: run };
}
