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
