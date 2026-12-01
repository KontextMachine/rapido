/**
 * The React hooks that read and write the fake backend.
 */

export {
  FakeBackendProvider,
  useFakeBackend,
  type FakeBackendProviderProps,
} from "./context.js";
export { useMutation, type MutationResult } from "./useMutation.js";
export { useQuery, useRecord, type QueryResult } from "./useQuery.js";
