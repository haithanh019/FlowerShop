import { parseDeploymentEnv, parseServerEnv } from "../src/lib/config/env-validation.js";

try {
  const env = { ...process.env, NODE_ENV: process.env.NODE_ENV ?? "development" };
  (env.NODE_ENV === "production" ? parseDeploymentEnv : parseServerEnv)(env);
  console.log("Server environment: PASS");
} catch (error) {
  console.error(`Server environment: FAIL - ${error.message}`);
  process.exitCode = 1;
}
