import { readFileSync } from "fs";
import { Requirements, Command, run } from "./onboard";

function readStdin(): Promise<string> {
  return new Promise((resolve, reject) => {
    let buf = "";
    process.stdin.setEncoding("utf-8");
    process.stdin.on("data", (chunk: string) => { buf += chunk; });
    process.stdin.on("end", () => resolve(buf));
    process.stdin.on("error", reject);
  });
}

async function main() {
  const reqsPath = process.argv[2];
  if (!reqsPath) {
    console.error("usage: onboard <requirements.json> < input.json");
    process.exit(1);
  }

  let reqs: Requirements;
  try {
    reqs = JSON.parse(readFileSync(reqsPath, "utf-8"));
  } catch (err) {
    console.error(`failed to load requirements from ${reqsPath}`);
    process.exit(1);
  }

  let commands: Command[];
  try {
    const raw = await readStdin();
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      console.error("input must be a JSON array");
      process.exit(1);
    }
    commands = parsed;
  } catch {
    console.error("couldn't parse input JSON from stdin");
    process.exit(1);
  }

  const results = commands.map((c) => run(c, reqs));
  console.log(JSON.stringify(results, null, 2));
}

main();