import { createContext, useContext, type ReactNode } from "react";
import type { FakeBackend } from "../store/index.js";

const FakeBackendContext = createContext<FakeBackend | null>(null);

/** The props of {@link FakeBackendProvider}. */
export interface FakeBackendProviderProps {
  /** The backend that the data hooks inside this provider read and write. */
  readonly backend: FakeBackend;
  readonly children?: ReactNode;
}

/**
 * Give a fake backend to the data hooks inside this provider.
 *
 * @example
 * const backend = createFakeBackend({ models: [User] });
 * <FakeBackendProvider backend={backend}>
 *   <App />
 * </FakeBackendProvider>
 */
export function FakeBackendProvider({ backend, children }: FakeBackendProviderProps): ReactNode {
  return <FakeBackendContext value={backend}>{children}</FakeBackendContext>;
}

/**
 * Return the fake backend of the nearest {@link FakeBackendProvider}.
 *
 * @throws If no provider is above the component.
 */
export function useFakeBackend(): FakeBackend {
  const backend = useContext(FakeBackendContext);
  if (backend === null) {
    throw new Error(
      "useFakeBackend and the data hooks must be inside a <FakeBackendProvider>.",
    );
  }
  return backend;
}
