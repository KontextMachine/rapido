import { defineScenario } from "@kontextmachine/rapido";
import { models } from "../models.js";
import { ada, people } from "./_people.js";

export default defineScenario({
  name: "empty",
  description: "A new team with no projects. Ada is logged in.",
  models,
  counts: { User: 0, Project: 0, Task: 0 },
  overrides: { User: people.filter((person) => person.id === "ada") },
  personas: [ada],
  currentUser: "ada",
});
