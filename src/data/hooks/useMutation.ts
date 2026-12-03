import { useCallback, useMemo, useRef, useState } from "react";
import type { InferCreate, InferRecord, Model } from "../model.js";
import type { FakeCallOptions } from "../store/index.js";
import { useFakeBackend } from "./context.js";

/**
 * The write operations on one model, and the state of the calls.
 *
 * Each operation reports a failure through `error`, and it does not reject.
 * So an event handler can call it without a `try` block. The functions keep
 * their identity between renders, and you can destructure them.
 */
export interface MutationResult<M extends Model> {
  /** Add a record. Resolve to the new record, or to `undefined` if the call fails. */
  readonly create: (
    input: InferCreate<M>,
    options?: FakeCallOptions,
  ) => Promise<InferRecord<M> | undefined>;
  /** Change fields of a record. Resolve to the changed record, or to `undefined` if the call fails. */
  readonly update: (
    id: string,
    changes: Partial<InferRecord<M>>,
    options?: FakeCallOptions,
  ) => Promise<InferRecord<M> | undefined>;
  /** Remove a record. Resolve to `true`, or to `false` if the call fails. */
  readonly delete: (id: string, options?: FakeCallOptions) => Promise<boolean>;
  /** True while at least one call runs. */
  readonly isPending: boolean;
  /** The error of the last call that started, or `undefined` if it succeeded. */
  readonly error: Error | undefined;
  /** Clear `error`. */
  readonly reset: () => void;
}

type Outcome<T> = { readonly ok: true; readonly value: T } | { readonly ok: false };

/**
 * Write the records of a model to the fake backend. After a write, each
 * `useQuery` and `useRecord` of the same model reads again.
 *
 * @example
 * const { create, delete: remove, isPending, error } = useMutation(Todo);
 * <button disabled={isPending} onClick={() => void create({ title: "New" })}>
 *   Add
 * </button>
 * {error && <p>{error.message}</p>}
 */
export function useMutation<M extends Model>(model: M): MutationResult<M> {
  const collection = useFakeBackend().collection(model);
  const [pending, setPending] = useState(0);
  const [error, setError] = useState<Error | undefined>(undefined);
  // The number of the last call that started. Only that call sets `error`.
  const lastCall = useRef(0);

  const run = useCallback(async <T>(call: () => Promise<T>): Promise<Outcome<T>> => {
    lastCall.current += 1;
    const number = lastCall.current;
    setPending((value) => value + 1);
    try {
      const value = await call();
      if (number === lastCall.current) setError(undefined);
      return { ok: true, value };
    } catch (caught: unknown) {
      if (number === lastCall.current) {
        setError(caught instanceof Error ? caught : new Error(String(caught)));
      }
      return { ok: false };
    } finally {
      setPending((value) => value - 1);
    }
  }, []);

  const operations = useMemo(
    () => ({
      async create(input: InferCreate<M>, options?: FakeCallOptions) {
        const result = await run(() => collection.create(input, options));
        return result.ok ? result.value : undefined;
      },
      async update(id: string, changes: Partial<InferRecord<M>>, options?: FakeCallOptions) {
        const result = await run(() => collection.update(id, changes, options));
        return result.ok ? result.value : undefined;
      },
      async delete(id: string, options?: FakeCallOptions) {
        const result = await run(() => collection.delete(id, options));
        return result.ok;
      },
      reset() {
        setError(undefined);
      },
    }),
    [collection, run],
  );

  return { ...operations, isPending: pending > 0, error };
}
