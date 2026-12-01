// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
} from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  createFakeBackend,
  defineModel,
  f,
  FakeBackendError,
  FakeBackendProvider,
  useFakeBackend,
  useMutation,
  useQuery,
  useRecord,
  type FakeBackend,
  type FakeCallOptions,
} from "../index.js";

const Todo = defineModel("Todo", {
  id: f.id(),
  title: f.string(),
  done: f.boolean().default(false),
});

const initialData = {
  Todo: [
    { id: "t1", title: "Buy milk", done: false },
    { id: "t2", title: "Write tests", done: true },
  ],
};

/** Make a backend in memory. Each test sets the latency, so no test depends on the default. */
function makeBackend(options: FakeCallOptions = {}): FakeBackend {
  return createFakeBackend({
    models: [Todo],
    initialData,
    persist: false,
    seed: 1,
    latency: 0,
    ...options,
  });
}

function wrapperFor(backend: FakeBackend) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return <FakeBackendProvider backend={backend}>{children}</FakeBackendProvider>;
  };
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("useFakeBackend", () => {
  it("returns the backend of the provider", () => {
    const backend = makeBackend();
    const { result } = renderHook(() => useFakeBackend(), { wrapper: wrapperFor(backend) });
    expect(result.current).toBe(backend);
  });

  it("throws a clear error outside a provider", () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    expect(() => renderHook(() => useFakeBackend())).toThrow(/FakeBackendProvider/);
  });
});

describe("useQuery", () => {
  it("shows the loading state and then the data", async () => {
    const backend = makeBackend();
    const { result } = renderHook(
      () => useQuery(Todo, { orderBy: { field: "title" } }),
      { wrapper: wrapperFor(backend) },
    );
    expect(result.current.isLoading).toBe(true);
    expect(result.current.data).toBeUndefined();

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });
    expect(result.current.error).toBeUndefined();
    expect(result.current.data?.total).toBe(2);
    expect(result.current.data?.items.map((todo) => todo.title)).toEqual([
      "Buy milk",
      "Write tests",
    ]);
  });

  it("shows the error state if the call fails", async () => {
    const backend = makeBackend({ errorRate: 1 });
    const { result } = renderHook(() => useQuery(Todo), { wrapper: wrapperFor(backend) });

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });
    expect(result.current.data).toBeUndefined();
    expect(result.current.error).toBeInstanceOf(FakeBackendError);
    expect((result.current.error as FakeBackendError).code).toBe("simulated");
  });

  it("reads again after refetch", async () => {
    const backend = makeBackend();
    const list = vi.spyOn(backend.collection(Todo), "list");
    const { result } = renderHook(() => useQuery(Todo), { wrapper: wrapperFor(backend) });
    await waitFor(() => {
      expect(result.current.data?.total).toBe(2);
    });
    const calls = list.mock.calls.length;

    act(() => {
      result.current.refetch();
    });
    await waitFor(() => {
      expect(list.mock.calls.length).toBe(calls + 1);
    });
    await waitFor(() => {
      expect(result.current.isFetching).toBe(false);
    });
  });

  it("ignores the result of an older query", async () => {
    const backend = makeBackend();
    const { result, rerender } = renderHook(
      ({ title, latency }: { title: string; latency: number }) =>
        useQuery(Todo, { where: { title }, latency }),
      {
        wrapper: wrapperFor(backend),
        initialProps: { title: "Buy milk", latency: 50 },
      },
    );
    rerender({ title: "Write tests", latency: 0 });

    await waitFor(() => {
      expect(result.current.data?.items[0]?.title).toBe("Write tests");
    });
    // Wait until the slow first call ends. Its result must not replace the new one.
    await new Promise((resolve) => setTimeout(resolve, 80));
    expect(result.current.data?.items[0]?.title).toBe("Write tests");
  });

  it("does not read again at each render for an inline where function", async () => {
    const backend = makeBackend();
    const list = vi.spyOn(backend.collection(Todo), "list");
    const { result, rerender } = renderHook(
      () => useQuery(Todo, { where: (todo) => !todo.done }),
      { wrapper: wrapperFor(backend) },
    );
    await waitFor(() => {
      expect(result.current.data?.total).toBe(1);
    });
    rerender();
    rerender();
    expect(list).toHaveBeenCalledTimes(1);
  });
});

describe("useRecord", () => {
  it("reads one record by its id", async () => {
    const backend = makeBackend();
    const { result } = renderHook(() => useRecord(Todo, "t1"), {
      wrapper: wrapperFor(backend),
    });
    expect(result.current.isLoading).toBe(true);
    await waitFor(() => {
      expect(result.current.data?.title).toBe("Buy milk");
    });
  });

  it("returns null if no record has the id", async () => {
    const backend = makeBackend();
    const { result } = renderHook(() => useRecord(Todo, "missing"), {
      wrapper: wrapperFor(backend),
    });
    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });
    expect(result.current.data).toBeNull();
  });

  it("reads nothing if the id is undefined", () => {
    const backend = makeBackend();
    const get = vi.spyOn(backend.collection(Todo), "get");
    const { result } = renderHook(() => useRecord(Todo, undefined), {
      wrapper: wrapperFor(backend),
    });
    expect(result.current.isLoading).toBe(false);
    expect(result.current.data).toBeUndefined();
    expect(get).not.toHaveBeenCalled();
  });

  it("reads again after an update to the model", async () => {
    const backend = makeBackend();
    const { result } = renderHook(() => useRecord(Todo, "t1"), {
      wrapper: wrapperFor(backend),
    });
    await waitFor(() => {
      expect(result.current.data?.done).toBe(false);
    });
    await act(() => backend.collection(Todo).update("t1", { done: true }));
    await waitFor(() => {
      expect(result.current.data?.done).toBe(true);
    });
  });
});

describe("useMutation", () => {
  function TodoApp() {
    const { data, isLoading } = useQuery(Todo, { orderBy: { field: "title" } });
    const { create, update, delete: remove, isPending } = useMutation(Todo);
    if (isLoading) return <p>Loading</p>;
    return (
      <>
        <ul>
          {data?.items.map((todo) => (
            <li key={todo.id}>
              {todo.title} {todo.done ? "(done)" : ""}
            </li>
          ))}
        </ul>
        <button type="button" disabled={isPending} onClick={() => void create({ title: "Call Ada" })}>
          Add
        </button>
        <button type="button" onClick={() => void update("t1", { done: true })}>
          Finish
        </button>
        <button type="button" onClick={() => void remove("t2")}>
          Remove
        </button>
      </>
    );
  }

  it("updates a list that a query shows", async () => {
    const backend = makeBackend();
    render(<TodoApp />, { wrapper: wrapperFor(backend) });
    expect(await screen.findAllByRole("listitem")).toHaveLength(2);

    fireEvent.click(screen.getByRole("button", { name: "Add" }));
    expect(await screen.findByText(/Call Ada/)).toBeTruthy();
    expect(screen.getAllByRole("listitem")).toHaveLength(3);

    fireEvent.click(screen.getByRole("button", { name: "Finish" }));
    expect(await screen.findByText(/Buy milk \(done\)/)).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Remove" }));
    await waitFor(() => {
      expect(screen.queryByText(/Write tests/)).toBeNull();
    });
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
  });

  it("returns the record and sets isPending while the call runs", async () => {
    const backend = makeBackend({ latency: 20 });
    const { result } = renderHook(() => useMutation(Todo), { wrapper: wrapperFor(backend) });
    expect(result.current.isPending).toBe(false);

    let created: Promise<unknown> = Promise.resolve();
    act(() => {
      created = result.current.create({ title: "Call Ada" });
    });
    expect(result.current.isPending).toBe(true);

    let record: unknown;
    await act(async () => {
      record = await created;
    });
    expect(record).toMatchObject({ title: "Call Ada", done: false });
    expect(result.current.isPending).toBe(false);
    expect(result.current.error).toBeUndefined();
  });

  it("sets error and does not reject if the call fails", async () => {
    const backend = makeBackend({ errorRate: 1 });
    const { result } = renderHook(() => useMutation(Todo), { wrapper: wrapperFor(backend) });

    let record: unknown = "unset";
    let removed: boolean | undefined;
    await act(async () => {
      record = await result.current.update("t1", { done: true });
      removed = await result.current.delete("t2");
    });
    expect(record).toBeUndefined();
    expect(removed).toBe(false);
    expect(result.current.error).toBeInstanceOf(FakeBackendError);
    expect(result.current.isPending).toBe(false);

    act(() => {
      result.current.reset();
    });
    expect(result.current.error).toBeUndefined();
  });
});
