/**
 * Scenarios: presets of data and state for a prototype.
 */

export {
  checkScenarios,
  createScenarioBackend,
  defineScenario,
  generateScenarioData,
  isScenario,
  pickScenario,
  scenarioNamespace,
  type Persona,
  type Scenario,
  type ScenarioBackendOptions,
  type ScenarioOptions,
} from "./scenario.js";
export {
  ScenarioProvider,
  useScenario,
  type ScenarioContextValue,
  type ScenarioProviderProps,
} from "./ScenarioProvider.js";
export {
  ScenarioToolbar,
  type ScenarioToolbarPosition,
  type ScenarioToolbarProps,
} from "./ScenarioToolbar.js";
export {
  createScenarioAuth,
  scenarioAuthKey,
  type ScenarioAuth,
  type ScenarioAuthOptions,
} from "./auth-store.js";
export {
  AuthProvider,
  RequireLogin,
  useAuth,
  useCurrentUser,
  type AuthProviderProps,
  type AuthValue,
  type CurrentUser,
  type RequireLoginProps,
} from "./auth.js";
export { LoginScreen, type LoginScreenProps } from "./LoginScreen.js";
