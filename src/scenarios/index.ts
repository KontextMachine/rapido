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
  useFlow,
  useScenario,
  type FlowValue,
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
export {
  checkFlow,
  createFlowRunner,
  scenarioFlowKey,
  type Flow,
  type FlowContext,
  type FlowRunner,
  type FlowRunnerOptions,
  type FlowSnapshot,
  type FlowStep,
} from "./flow.js";
export { LoginScreen, type LoginScreenProps } from "./LoginScreen.js";
