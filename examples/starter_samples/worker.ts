/**
 * The worker entry point.
 *
 *   bin/vgi-nyfed-worker                      # stdio: what DuckDB launches by default
 *   bin/vgi-nyfed-worker --http --port 8000   # HTTP: for Docker / hosted deploys
 *   bin/vgi-nyfed-worker --help
 *
 * Attach it from DuckDB:
 *
 *   ATTACH 'nyfed' (TYPE vgi, LOCATION '/abs/path/to/bin/vgi-nyfed-worker');
 */

import { serve } from "../../src/cli.ts";
import { CATALOG_DOC_LLM, SOURCE_URL, VERSION } from "../../src/meta.ts";
import { CATALOG } from "./catalog.ts";

if (import.meta.main) {
  serve(CATALOG, { version: VERSION, doc: CATALOG_DOC_LLM, repositoryUrl: SOURCE_URL });
}
