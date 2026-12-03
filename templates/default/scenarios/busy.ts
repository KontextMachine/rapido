import { defineScenario } from "@kontextmachine/rapido";
import { models } from "../models.js";

export default defineScenario({
  name: "busy",
  description: "A user with many tasks.",
  models,
  counts: { Task: 12 },
  overrides: { Task: [{ id: "first", title: "Read the Rapido README", done: false }] },
  default: true,
});
