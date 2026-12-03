import { defineModel, f, type InferRecord, type Model } from "@kontextmachine/rapido";

/** A member of the team. A persona logs in as one user. */
export const User = defineModel("User", {
  id: f.id(),
  name: f.string(),
  email: f.string(),
  role: f.enum(["admin", "member"]),
  // The hasMany relation refers to Task before its declaration, so the function
  // has an explicit return type.
  tasks: f.hasMany((): Model => Task, "assigneeId"),
});

/** A project of the team. Each project holds tasks. */
export const Project = defineModel("Project", {
  id: f.id(),
  // The generator infers a person name for a "name" field. A project needs a
  // different value, so this field has its own generator.
  name: f.string().generate(({ faker }) => faker.commerce.productName()),
  description: f.string(),
  tasks: f.hasMany((): Model => Task, "projectId"),
});

/** A task in a project. One user does the task. */
export const Task = defineModel("Task", {
  id: f.id(),
  title: f.string(),
  done: f.boolean().default(false),
  priority: f.enum(["low", "medium", "high"]),
  dueDate: f.date(),
  projectId: f.belongsTo(() => Project),
  assigneeId: f.belongsTo(() => User),
});

export type UserRecord = InferRecord<typeof User>;
export type TaskRecord = InferRecord<typeof Task>;

/** The models of the prototype. Each scenario imports this list. */
export const models = [User, Project, Task];
