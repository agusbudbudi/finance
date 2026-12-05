import { FormEvent, useCallback, useRef, useState } from "react";

/**
 * Busy state for a save / confirm action: `busy` drives the button's spinner + disabled state,
 * and a second click (or Enter) while saving is ignored.
 *
 *   const { busy, run, submit } = useSubmitting();
 *   <form onSubmit={submit(handleSave)}>…<Button type="submit" loading={busy}>Save</Button>
 *   <Button onClick={() => run(confirm)} loading={busy}>Confirm</Button>
 */
export const useSubmitting = () => {
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);

  const run = useCallback(async <T,>(fn: () => Promise<T> | T): Promise<T | undefined> => {
    if (lock.current) return undefined;
    lock.current = true;
    setBusy(true);
    try {
      return await fn();
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }, []);

  /** Form onSubmit handler: always prevents the native submit, then runs the handler once at a time. */
  const submit = useCallback(
    (handler: (e: FormEvent) => Promise<unknown> | unknown) => (e: FormEvent) => {
      e.preventDefault();
      void run(() => handler(e));
    },
    [run],
  );

  return { busy, run, submit };
};
