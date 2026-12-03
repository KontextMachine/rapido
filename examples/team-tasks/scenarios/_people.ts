// Rapido does not load a file in scenarios/ with a name that starts with "_". So
// this file can hold the parts that more than one scenario uses.
import type { Persona } from "@kontextmachine/rapido";
import { User, type UserRecord } from "../models.js";

/** The user records of the personas. Each record has a fixed id. */
export const people: UserRecord[] = [
  { id: "ada", name: "Ada Lovelace", email: "ada@example.com", role: "admin" },
  { id: "ben", name: "Ben Okafor", email: "ben@example.com", role: "member" },
];

/** Ada is an admin. An admin can delete a task. */
export const ada: Persona = {
  id: "ada",
  name: "Ada Lovelace (admin)",
  description: "Can add, complete and delete tasks.",
  model: User,
  userId: "ada",
};

/** Ben is a member. A member cannot delete a task. */
export const ben: Persona = {
  id: "ben",
  name: "Ben Okafor (member)",
  description: "Can add and complete tasks.",
  model: User,
  userId: "ben",
};
