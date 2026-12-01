import { defineModel, f } from "rapido";

export const Task = defineModel("Task", {
  id: f.id(),
  title: f.string(),
});

export const models = [Task];
