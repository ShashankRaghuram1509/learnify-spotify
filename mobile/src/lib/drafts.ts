import AsyncStorage from '@react-native-async-storage/async-storage';

/** Unsent answers, kept on this device so a crash, a flat battery or a closed tab loses nothing. */
const PREFIX = 'learnify.draft.';

export async function loadDraft<T>(id: string): Promise<T | null> {
  try {
    const text = await AsyncStorage.getItem(PREFIX + id);
    return text ? (JSON.parse(text) as T) : null;
  } catch {
    return null;
  }
}

export function saveDraft(id: string, value: unknown): void {
  AsyncStorage.setItem(PREFIX + id, JSON.stringify(value)).catch(() => undefined);
}

export function removeDraft(id: string): void {
  AsyncStorage.removeItem(PREFIX + id).catch(() => undefined);
}

/** On sign-out: the next person on this device must not see them. */
export async function clearDrafts(): Promise<void> {
  try {
    const all = await AsyncStorage.getAllKeys();
    await AsyncStorage.multiRemove(all.filter((key) => key.startsWith(PREFIX)));
  } catch {
    // nothing stored
  }
}
