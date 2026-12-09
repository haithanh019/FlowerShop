import { parseServerEnv } from "../src/lib/config/env-validation.js";

try {
  parseServerEnv({ ...process.env, NODE_ENV: process.env.NODE_ENV ?? "development" });
  console.log("Server environment: PASS");
} catch (error) {
  console.error(`Server environment: FAIL - ${error.message}`);
  process.exitCode = 1;
}
