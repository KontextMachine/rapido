import { defineScenario } from "@kontextmachine/rapido";
import { models } from "../models.js";

export default defineScenario({
  name: "empty",
  models,
  counts: { Task: 0 },
});
