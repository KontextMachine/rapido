import { defineScenario } from "rapido";
import { models } from "../models.js";
import { ada, ben, people } from "./_people.js";

export default defineScenario({
  name: "busy",
  description: "A busy team with many projects and tasks.",
  models,
  seed: 7,
  counts: { User: 6, Project: 5, Task: 60 },
  overrides: {
    User: people,
    Project: [
      {
        id: "launch",
        name: "Website launch",
        description: "Ship the new marketing site before the end of the quarter.",
      },
    ],
    Task: [
      {
        id: "first",
        title: "Write the launch announcement",
        done: false,
        priority: "high",
        projectId: "launch",
        assigneeId: "ada",
      },
      { title: "Check the pages on a phone", done: false, priority: "medium", projectId: "launch", assigneeId: "ada" },
      { title: "Fix the broken links", done: false, priority: "low", projectId: "launch", assigneeId: "ben" },
    ],
  },
  personas: [ada, ben],
  // No persona is logged in at the start, so the app shows the login screen.
  currentUser: null,
  default: true,
});
