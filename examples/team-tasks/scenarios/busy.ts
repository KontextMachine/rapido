import { defineScenario } from "@kontextmachine/rapido";
import { models, Task } from "../models.js";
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
  // A guided demo. The scenario toolbar shows the current step.
  flow: {
    title: "Finish the launch",
    steps: [
      {
        title: "Log in as Ada",
        instructions: "Choose Ada on the login screen.",
        until: ({ user }) => user?.persona.id === "ada",
      },
      {
        title: "Open the launch project",
        instructions: "The app opens the project. Read the tasks, then click Next.",
        navigate: "/projects/launch",
      },
      {
        title: "Mark the task done",
        instructions: "Tick 'Write the launch announcement'.",
        enter: async ({ backend }) => {
          await backend.collection(Task).update("first", { done: false });
        },
        until: async ({ backend }) => (await backend.collection(Task).get("first"))?.done === true,
      },
    ],
  },
});
