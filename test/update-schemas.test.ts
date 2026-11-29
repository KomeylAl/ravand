import { describe, expect, it } from "vitest";
import { updateProjectSchema, updateTaskSchema } from "@/lib/validation";

describe("updateProjectSchema", () => {
  it("leaves omitted fields undefined so a partial save never resets them", () => {
    const parsed = updateProjectSchema.parse({ id: "project-1" });
    expect(parsed.memberIds).toBeUndefined();
    expect(parsed.knownMemberIds).toBeUndefined();
    expect(parsed.status).toBeUndefined();
    expect(parsed.priority).toBeUndefined();
    expect(parsed.visibility).toBeUndefined();
    expect(parsed.currency).toBeUndefined();
    expect(parsed.description).toBeUndefined();
    expect(parsed.startDate).toBeUndefined();
    expect(parsed.contractValue).toBeUndefined();
  });

  it("treats empty form values as explicit clears", () => {
    const parsed = updateProjectSchema.parse({ id: "project-1", description: "", clientId: "", dueDate: "" });
    expect(parsed.description).toBeNull();
    expect(parsed.clientId).toBeNull();
    expect(parsed.dueDate).toBeNull();
  });
});

describe("updateTaskSchema", () => {
  it("does not inject creation defaults into partial updates", () => {
    const parsed = updateTaskSchema.parse({ id: "task-1" });
    expect(parsed.priority).toBeUndefined();
    expect(parsed.progress).toBeUndefined();
    expect(parsed.estimateMinutes).toBeUndefined();
    expect(parsed.clientVisible).toBeUndefined();
    expect(parsed.labelIds).toBeUndefined();
    expect(parsed.watcherIds).toBeUndefined();
  });
});