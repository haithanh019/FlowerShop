import "@testing-library/jest-dom/vitest";
import { cleanup, configure } from "@testing-library/react";
import { afterEach } from "vitest";

// The default of one second is too short while a build runs on the same computer.
configure({ asyncUtilTimeout: 4000 });

if (typeof document !== "undefined") {
  afterEach(cleanup);
}
