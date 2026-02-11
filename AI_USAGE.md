# AI Usage Disclosure

Core architecture, logic, and validation are entirely manual work. AI was used only for test scaffolding and boilerplate reduction.

**AI used for:**
- Test structure and edge-case suggestions
- Factory functions for DRY test data construction
- README research and initial drafting

## Test Generation Prompt

A comprehensive, senior engineer-level prompt guided the test suite creation:

```
ROLE & CONTEXT
You are a senior test engineer reviewing a Node.js onboarding flow system.
The system has these functions:
- matchingFlows(user, reqs): Find flows matching user profile
- nextStep(user, flow, reqs): Find next incomplete step in a flow
- submit(...): Validate and process form submissions

OBJECTIVE
Write a comprehensive integration test suite using Node's built-in test module (not Jest).
Focus on edge cases and real-world failure scenarios.

CONSTRAINTS
- Use node:test and node:assert (built-in modules)
- DO NOT use external test frameworks
- Factory functions are REQUIRED to reduce boilerplate
- Each test must test ONE specific behavior
- Test names must clearly state what they verify

SUCCESS CRITERIA
5 parent tests with 13 total test cases (including subtests):
  - Type validation: 2 subtests (reject non-string names, invalid date formats)
  - Invalid calendar dates: Validated via Date round-trip
  - Flow matching edge cases: 4 subtests (null country, empty string, non-existent country, valid match)
  - Error codes: 3 subtests (flow_not_found, step_not_found, not_next_step)
  - Multi-step progression: 2 tests (first step succeeds + shows next step; second step completes flow)

IMPLEMENTATION PATTERN
Use async (t) parameter with for...of loops and await t.test() for proper subtest display:
  ```typescript
  test("parent test", async (t) => {
    for (const testCase of cases) {
      await t.test(testCase.name, () => {
        // assertions
      });
    }
  });
  ```

Factory functions eliminate repetition (only extract if used 3+ times):
  - getFlows(userId, country) - create get_flows command
  - submit(userId, country, flow, step, data, userOverrides) - create submit command

All tests follow implicit AAA pattern (Arrange-Act-Assert)
```

## README Generation Prompt

AI researched assessment README best practices via web search, then drafted the README with this guidance:
```
You are writing a README for a technical code assessment submission.

GOAL
Create a concise, professional README that demonstrates both technical competency and communication skills.

KEY ELEMENTS
- Problem statement: What does the system solve?
- Design decisions: Why did you make architectural choices?
- How to run: Clear, copy-paste-ready commands
- Testing: How to validate the solution
- Implementation details: Highlight the tricky parts
- Key assumptions: What did you assume about the problem?

TONE
Professional and concise. Show thoughtfulness without being verbose. A hiring manager with limited time should immediately understand what you built and why.
```
