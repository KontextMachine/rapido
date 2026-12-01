// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { createFakeBackend, defineModel, f } from "../index.js";

const Note = defineModel("Note", { id: f.id(), text: f.string() });

describe("the fake backend in a browser", () => {
  it("saves to localStorage by default", async () => {
    localStorage.clear();
    const options = { models: [Note], latency: 0, initialData: { Note: [{ id: "n1", text: "a" }] } };
    const first = createFakeBackend(options);
    expect(first.storageKey).toBe("rapido:fake-backend:default");
    await first.collection(Note).update("n1", { text: "b" });
    expect(localStorage.getItem("rapido:fake-backend:default")).toContain('"b"');

    const second = createFakeBackend(options);
    expect((await second.collection(Note).get("n1"))?.text).toBe("b");
    second.reset();
    expect((await createFakeBackend(options).collection(Note).get("n1"))?.text).toBe("a");
  });
});
