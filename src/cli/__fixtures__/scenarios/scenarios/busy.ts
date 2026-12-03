import { defineScenario } from "@kontextmachine/rapido";
import { models } from "../models.js";

export default defineScenario({
  name: "busy",
  models,
  seed: 7,
  counts: { Task: 30 },
  overrides: { Task: [{ id: "pinned", title: "Rapido scenarios fixture: pinned task" }] },
  default: true,
});
