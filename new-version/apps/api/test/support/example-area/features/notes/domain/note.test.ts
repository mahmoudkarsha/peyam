import { describe, expect, it } from "vitest";
import { NoteAlreadySharedError } from "./note.errors.js";
import { NoteWasShared } from "./note.events.js";
import { Note } from "./note.js";

const written = () =>
  Note.write({ id: "note-1", organizationId: "organization-1", title: "Hi" });

describe("Note", () => {
  it("is private at first", () => {
    expect(written().state.status).toBe("PRIVATE");
  });

  it("tells once that it was shared", () => {
    const note = written();
    const at = new Date("2026-01-02T03:04:05Z");

    note.share(at);

    expect(note.state.status).toBe("SHARED");
    expect(note.takeEvents()).toEqual([new NoteWasShared("note-1", at)]);
    expect(note.takeEvents()).toEqual([]);
  });

  it("can't be shared twice", () => {
    const note = written();
    note.share(new Date());

    expect(() => {
      note.share(new Date());
    }).toThrow(NoteAlreadySharedError);
  });
});
