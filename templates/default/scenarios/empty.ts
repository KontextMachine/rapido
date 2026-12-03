import { defineScenario } from "@kontextmachine/rapido";
import { models } from "../models.js";

export default defineScenario({
  name: "empty",
  description: "A new user with no tasks.",
  models,
  counts: { Task: 0 },
});
