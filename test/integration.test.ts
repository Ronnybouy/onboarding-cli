import { test } from "node:test";
import assert from "node:assert";
import { run } from "../src/onboard";

const reqs = require("../requirements.json");

const r = (cmd: any) => run(cmd, reqs) as any;

const getFlows = (userId: string, country: any) => ({
  command: "get_flows",
  user: { id: userId, country },
});

function submit(
  userId: string,
  country: any,
  flow: string,
  step: string,
  data: any,
  userOverrides?: any
) {
  return {
    command: "submit",
    user: { id: userId, country, ...userOverrides },
    flow,
    step,
    data,
  };
}

test("should reject submissions with invalid date formats and types", async (t) => {
  const testCases = [
    {
      name: "incorrect field types",
      data: { full_name: 12345, date_of_birth: "not-a-date", city: "NYC" },
      expectedErrors: [
        { field: "full_name", rule: "string" },
        { field: "date_of_birth", rule: "date" },
      ],
    },
    {
      name: "invalid calendar dates",
      data: { full_name: "John", date_of_birth: "2024-02-30", city: "Berlin" },
      expectedErrors: [{ field: "date_of_birth", rule: "date" }],
    },
  ];

  for (const { name, data, expectedErrors } of testCases) {
    await t.test(name, () => {
      const command = submit("u1", "DE", "de_onboarding", "personal_information", data);
      const res = r(command);

      assert.strictEqual(res.submission_result, "failure");
      expectedErrors.forEach(({ field, rule }) => {
        assert.ok(
          res.submission_errors.some((e: any) => e.field === field && e.rule === rule),
          `Expected error for ${field}/${rule}`
        );
      });
    });
  }
});

test("should handle flow matching based on user country", async (t) => {
  const testCases = [
    { userId: "u2", country: null, expectedFlows: 0, description: "null country" },
    { userId: "u3", country: "", expectedFlows: 0, description: "empty string country" },
    { userId: "u4", country: "FR", expectedFlows: 0, description: "non-existent country" },
    { userId: "u5", country: "DE", expectedFlows: 1, description: "valid country match" },
  ];

  for (const { userId, country, expectedFlows, description } of testCases) {
    await t.test(description, () => {
      const res = r(getFlows(userId, country));
      assert.strictEqual(res.flows.length, expectedFlows);
    });
  }
});

test("should accept valid submission for first step and show next step pending", () => {
  const command = submit("u7", "US", "us_onboarding", "personal_information", {
    full_name: "Alice",
    date_of_birth: "1990-06-15",
    city: "NYC",
  });

  const res = r(command);

  assert.strictEqual(res.submission_result, "success");
  assert.strictEqual(res.flows[0].status, "pending");
  assert.strictEqual(res.flows[0].next_step.name, "identity_verification");
});

test("should return correct error codes for bad submissions", async (t) => {
  const cases = [
    {
      name: "flow_not_found for mismatched user",
      cmd: submit("u10", "US", "de_onboarding", "personal_information", {}),
      expectedError: "flow_not_found",
    },
    {
      name: "step_not_found for nonexistent step",
      cmd: submit("u11", "US", "us_onboarding", "nonexistent_step", {}),
      expectedError: "step_not_found",
    },
    {
      name: "not_next_step when skipping ahead",
      cmd: submit("u12", "US", "us_onboarding", "identity_verification", { passport_number: 123 }),
      expectedError: "not_next_step",
    },
  ];

  for (const { name, cmd, expectedError } of cases) {
    await t.test(name, () => {
      const res = r(cmd);
      assert.strictEqual(res.error, expectedError);
    });
  }
});

test("should accept valid submission for second step and complete flow", () => {
  const command = submit(
    "u7",
    "US",
    "us_onboarding",
    "identity_verification",
    { passport_number: 987654 },
    { full_name: "Alice", date_of_birth: "1990-06-15", city: "NYC" }
  );

  const res = r(command);

  assert.strictEqual(res.submission_result, "success");
  assert.strictEqual(res.flows[0].status, "complete");
});