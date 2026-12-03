import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

/**
 * The root directory of the Rapido package.
 *
 * This module is at `src/cli/` in the tests and at `dist/cli/` in the package. So the
 * root is two levels up in both cases.
 */
export const RAPIDO_ROOT = fileURLToPath(new URL("../../", import.meta.url));

/** The fields of Rapido's own `package.json` that the CLI reads. */
export interface RapidoPackage {
  /** The npm name of the package, for example `@kontextmachine/rapido`. */
  name: string;
  /** The version of the package. */
  version: string;
  /** If `true`, npm does not publish the package. So npm cannot install it by name. */
  private: boolean;
}

let cached: RapidoPackage | undefined;

/** Read the name, the version and the `private` field from Rapido's own `package.json`. */
export function readRapidoPackage(): RapidoPackage {
  if (cached === undefined) {
    const pkg = JSON.parse(readFileSync(new URL("../../package.json", import.meta.url), "utf8")) as {
      name: string;
      version: string;
      private?: boolean;
    };
    cached = { name: pkg.name, version: pkg.version, private: pkg.private === true };
  }
  return cached;
}
