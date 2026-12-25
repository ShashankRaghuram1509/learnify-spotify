import { useState } from 'react';

import { ApiError } from './api';
import { useToast } from './feedback';

export type Errors = Record<string, string>;

/**
 * Saving a form: `check` returns the problems to show at the fields (none = go on), `save` talks to the server.
 * What the server rejects is shown at the fields too, and always as a message in case the field isn't on screen.
 */
export function useSubmit() {
  const toast = useToast();
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);
  const submit = async (check: () => Partial<Errors>, save: () => Promise<void>) => {
    const problems = check() as Errors;
    setErrors(problems);
    if (Object.keys(problems).length || busy) return;
    setBusy(true);
    try {
      await save();
    } catch (error) {
      if (error instanceof ApiError) setErrors(error.fieldErrors);
      toast.error(error);
    } finally {
      setBusy(false);
    }
  };
  return { errors, busy, submit, toast };
}

export const isEmail = (text: string) => /^\S+@\S+\.\S+$/.test(text.trim());
export const isWebLink = (text: string) => /^https?:\/\/\S+$/i.test(text.trim());
/** Empty text as null, the way the API expects a field that is not filled in. */
export const orNull = (text: string) => text.trim() || null;
