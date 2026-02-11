export interface User {
  id: string;
  country: string;
  [k: string]: unknown;
}

export interface Requirements {
  data_types: Record<string, "string" | "number" | "date">;
  steps: Record<string, { fields: string[] }>;
  flows: Record<
    string,
    {
      conditions: Record<string, string>;
      steps: string[];
    }
  >;
}

export type Command =
  | { command: "get_flows"; user: User }
  | {
      command: "submit";
      user: User;
      flow: string;
      step: string;
      data: Record<string, unknown>;
    };

export interface FlowStatus {
  name: string;
  status: "pending" | "complete";
  next_step?: { name: string; fields: string[] };
}

export type CommandResult = {
  user: string;
  flows?: FlowStatus[];
  flow?: string;
  error?: string;
  submission_result?: "success" | "failure";
  submission_errors?: { field: string; rule: string }[];
};

// TODO: maybe validate requirements.json schema on load too

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function validDate(v: unknown): boolean {
  if (typeof v !== "string" || !DATE_RE.test(v)) return false;

  const parts = v.split("-");
  const yr = parseInt(parts[0], 10);
  const mo = parseInt(parts[1], 10);
  const day = parseInt(parts[2], 10);

  if (mo < 1 || mo > 12 || day < 1 || day > 31) return false;
  if (yr < 1) return false;

  // round-trip to catch impossible dates (feb 30 etc)
  const d = new Date(yr, mo - 1, day);
  return (
    d.getFullYear() === yr && d.getMonth() === mo - 1 && d.getDate() === day
  );
}

function checkField(val: unknown, dtype: string): boolean {
  switch (dtype) {
    case "string":
      return typeof val === "string";
    case "number":
      return typeof val === "number" && Number.isFinite(val);
    case "date":
      return validDate(val);
    default:
      return false;
  }
}

const matchesConds = (user: User, conds: Record<string, string>) =>
  Object.entries(conds).every(([k, v]) => user[k] === v);

function matchingFlows(user: User, reqs: Requirements): string[] {
  const entries = Object.entries(reqs.flows);
  const out: string[] = [];
  for (const [name, cfg] of entries) {
    if (matchesConds(user, cfg.conditions)) out.push(name);
  }
  return out;
}

function stepDone(user: User, step: string, reqs: Requirements): boolean {
  const cfg = reqs.steps[step];
  if (!cfg || !cfg.fields) return false;

  return cfg.fields.every((f) => {
    const val = user[f];
    if (val === undefined || val === null) return false;
    const dtype = reqs.data_types[f];
    return dtype && checkField(val, dtype);
  });
}

function nextStep(user: User, flow: string, reqs: Requirements): string | null {
  const cfg = reqs.flows[flow];
  if (!cfg || !cfg.steps) return null;
  for (const s of cfg.steps) {
    if (!stepDone(user, s, reqs)) return s;
  }
  return null;
}

function flowStatuses(user: User, reqs: Requirements): FlowStatus[] {
  const matched = matchingFlows(user, reqs);
  const out: FlowStatus[] = [];

  for (const name of matched) {
    const next = nextStep(user, name, reqs);

    if (next == null) {
      out.push({ name, status: "complete" });
      continue;
    }

    const sCfg = reqs.steps[next];
    if (!sCfg) {
      // broken config edge case — treat as complete
      out.push({ name, status: "complete" });
      continue;
    }

    out.push({
      name,
      status: "pending",
      next_step: { name: next, fields: [...sCfg.fields] },
    });
  }

  return out;
}

function submit(
  user: User,
  flow: string,
  step: string,
  data: Record<string, unknown>,
  reqs: Requirements,
): CommandResult {
  const matched = matchingFlows(user, reqs);

  if (!matched.includes(flow)) {
    return { user: user.id, flow, error: "flow_not_found" };
  }

  const fCfg = reqs.flows[flow];

  if (fCfg.steps && fCfg.steps.includes(step)) {
    const expected = nextStep(user, flow, reqs);

    if (expected !== step) {
      return { user: user.id, flow, error: "not_next_step" };
    }

    const sCfg = reqs.steps[step];
    if (!sCfg) {
      // shouldn't be reachable with a valid requirements file
      return { user: user.id, flow, error: "step_not_found" };
    }

    const fields = sCfg.fields;

    // collect all errors rather than bailing on the first one —
    // nicer UX if the caller can show everything at once
    const errs: { field: string; rule: string }[] = [];
    for (const f of fields) {
      const dtype = reqs.data_types[f];
      const val = data[f];
      if (val === undefined || val === null || !checkField(val, dtype)) {
        errs.push({ field: f, rule: dtype });
      }
    }

    if (errs.length > 0) {
      return {
        user: user.id,
        submission_result: "failure",
        submission_errors: errs,
        flows: flowStatuses(user, reqs),
      };
    } else {
      // TODO: should we deep-clone user here? spread is shallow but probably fine for now
      const merged: User = { ...user };
      for (const f of fields) {
        if (data[f] !== undefined) merged[f] = data[f];
      }
      return {
        user: user.id,
        submission_result: "success",
        flows: flowStatuses(merged, reqs),
      };
    }
  } else {
    return { user: user.id, flow, error: "step_not_found" };
  }
}

export function run(cmd: Command, reqs: Requirements): CommandResult {
  if (cmd.command === "get_flows") {
    return { user: cmd.user.id, flows: flowStatuses(cmd.user, reqs) };
  }
  if (cmd.command === "submit") {
    return submit(cmd.user, cmd.flow, cmd.step, cmd.data, reqs);
  }
  // shouldn't get here if the input is well-formed, but just in case
  return { user: (cmd as any).user?.id ?? "unknown", error: "unknown_command" };
}
