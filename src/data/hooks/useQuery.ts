import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { InferRecord, Model } from "../model.js";
import type {
  FakeCallOptions,
  FakeCollection,
  FakeListQuery,
  FakeListResult,
} from "../store/index.js";
import { useFakeBackend } from "./context.js";

/** The state of a read from the fake backend. */
export interface QueryResult<T> {
  /**
   * The last result of the current query. It is `undefined` before the first
   * result arrives. A refetch keeps the old result until the new one arrives.
   */
  readonly data: T | undefined;
  /** The error of the last call, or `undefined` if the last call succeeded. */
  readonly error: Error | undefined;
  /** True while a call runs and no result of the current query exists. */
  readonly isLoading: boolean;
  /** True while a call runs. This includes a refetch. */
  readonly isFetching: boolean;
  /** Read the data again. */
  readonly refetch: () => void;
}

interface FetchState<T> {
  readonly collection: FakeCollection<Model>;
  readonly key: string;
  readonly data: T | undefined;
  readonly error: Error | undefined;
  readonly fetching: boolean;
}

/**
 * Run a read and keep its state. A change to the model starts a new read. A
 * change of `key` starts a new read and drops the old data.
 */
function useFetch<T>(
  collection: FakeCollection<Model>,
  key: string,
  enabled: boolean,
  read: () => Promise<T>,
): QueryResult<T> {
  // The latest read function. The key, not the function identity, decides when to read again.
  const readRef = useRef(read);
  readRef.current = read;

  const subscribe = useCallback(
    (listener: () => void) => collection.subscribe(listener),
    [collection],
  );
  const getVersion = useCallback(() => collection.version(), [collection]);
  const version = useSyncExternalStore(subscribe, getVersion);
  const [nonce, setNonce] = useState(0);
  const [state, setState] = useState<FetchState<T> | undefined>(undefined);

  useEffect(() => {
    if (!enabled) return undefined;
    // Each effect run has its own flag. A result of an older run then cannot
    // replace the result of a newer run.
    let current = true;
    setState((prev) =>
      prev !== undefined && owns(prev, collection, key)
        ? { ...prev, fetching: true }
        : { collection, key, data: undefined, error: undefined, fetching: true },
    );
    readRef.current().then(
      (data) => {
        if (current) setState({ collection, key, data, error: undefined, fetching: false });
      },
      (error: unknown) => {
        if (!current) return;
        setState((prev) => ({
          collection,
          key,
          data: prev !== undefined && owns(prev, collection, key) ? prev.data : undefined,
          error: toError(error),
          fetching: false,
        }));
      },
    );
    return () => {
      current = false;
    };
  }, [collection, key, enabled, version, nonce]);

  const refetch = useCallback(() => {
    setNonce((value) => value + 1);
  }, []);

  // Before the effect runs for a new key or a new backend, the state still
  // belongs to the old key or the old backend.
  const own = state !== undefined && owns(state, collection, key) ? state : undefined;
  const isFetching = enabled && (own?.fetching ?? true);
  return {
    data: own?.data,
    error: own?.error,
    isLoading: isFetching && own?.data === undefined,
    isFetching,
    refetch,
  };
}

/**
 * Return true if the state belongs to the collection and the key. A different
 * collection comes from a different backend, for example after a scenario
 * change. Its data does not apply.
 */
function owns<T>(state: FetchState<T>, collection: FakeCollection<Model>, key: string): boolean {
  return state.key === key && state.collection === collection;
}

function toError(error: unknown): Error {
  return error instanceof Error ? error : new Error(String(error));
}

/**
 * Turn a query into a string that stays the same for an equal query. A
 * function becomes its source text, so an inline `where` function does not
 * start a new read at each render.
 */
function queryKey(query: object | undefined): string {
  return JSON.stringify(query ?? {}, (_name, value: unknown) =>
    typeof value === "function" ? `fn:${String(value)}` : value,
  );
}

/**
 * Read the records of a model from the fake backend. The hook reads again
 * after each change to the model, for example after a `useMutation` call.
 *
 * The hook compares queries by value. A `where` function counts as equal to a
 * function with the same source text. If a `where` function reads a value
 * that changes, give that value in an object filter instead, or call `refetch`.
 *
 * @example
 * const { data, error, isLoading } = useQuery(Post, {
 *   where: { authorId: userId },
 *   orderBy: { field: "createdAt", direction: "desc" },
 *   limit: 20,
 * });
 * if (isLoading) return <Spinner />;
 * if (error) return <p>{error.message}</p>;
 * return <PostList posts={data?.items ?? []} total={data?.total ?? 0} />;
 */
export function useQuery<M extends Model>(
  model: M,
  query?: FakeListQuery<InferRecord<M>>,
): QueryResult<FakeListResult<InferRecord<M>>> {
  const collection = useFakeBackend().collection(model);
  return useFetch(collection, queryKey(query), true, () => collection.list(query));
}

/**
 * Read one record of a model from the fake backend by its id. The hook reads
 * again after each change to the model.
 *
 * `data` is `null` if no record has the id. If `id` is `undefined`, the hook
 * reads nothing, and `isLoading` is false.
 *
 * @example
 * const { id } = useParams<"id">();
 * const { data: user, isLoading } = useRecord(User, id);
 */
export function useRecord<M extends Model>(
  model: M,
  id: string | undefined,
  options?: FakeCallOptions,
): QueryResult<InferRecord<M> | null> {
  const collection = useFakeBackend().collection(model);
  return useFetch(
    collection,
    queryKey({ id, options }),
    id !== undefined,
    async () => (id === undefined ? null : ((await collection.get(id, options)) ?? null)),
  );
}
