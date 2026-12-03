/** The React context that holds the login state of the active scenario. */

import { createContext } from "react";
import type { ScenarioAuth } from "./auth-store.js";

export const AuthContext = createContext<ScenarioAuth | null>(null);
