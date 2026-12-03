import { defineModel, f } from "@kontextmachine/rapido";

/** A task in the to-do list. */
export const Task = defineModel("Task", {
  id: f.id(),
  title: f.string(),
  done: f.boolean(),
});

/** The models of the prototype. Each scenario imports this list. */
export const models = [Task];
