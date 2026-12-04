import { afterAll, beforeAll, expect, test } from "bun:test";
import { join } from "node:path";
import { Arguments, codecFor, decimal128, VgiClient } from "@query-farm/vgi";
import { subprocessConnect } from "@query-farm/vgi-rpc";
import { type Artifact, hash } from "../src/data/source.ts";
import { parseHoldings } from "../src/markets.ts";

const ROOT = join(import.meta.dir, "..");
let client: VgiClient;
beforeAll(() => {
  client = new VgiClient(
    subprocessConnect([process.execPath, "run", join(ROOT, "src/worker.ts")], {
      env: { FED_FIXTURE_DIR: join(ROOT, "test/fixtures") },
      stderr: "inherit",
    }),
  );
});
afterAll(() => client?.close());

async function rows(name: string, positional: unknown[] = [], named: Record<string, unknown> = {}) {
  const result: Record<string, unknown>[] = [];
  for await (const batch of client.tableFunctionRows({
    functionName: name,
    arguments: new Arguments(positional, new Map(Object.entries(named))),
    int64: "bigint",
  }))
    result.push(...batch);
  return result;
}

test("SOMA keeps par value distinct from current face and missing coupon", async () => {
  const data = await rows("soma_holdings", ["2026-12-02"]);
  expect(data).toHaveLength(3);
  expect(data[0]?.cusip).toBe("001234567");
  expect(codecFor(decimal128(38, 2)).rawToCanonical(data[0]?.par_value)).toBe(900719925474099300n);
  expect(data[0]?.coupon_percent).toBeNull();
  expect(data[2]?.par_value).toBeNull();
  expect(codecFor(decimal128(38, 2)).rawToCanonical(data[2]?.current_face_value)).toBe(6128752072440n);
  expect(data[2]?.is_aggregated).toBe(true);
});

test("available dates and empty holdings remain correctly typed", async () => {
  expect(await rows("soma_dates")).toHaveLength(2);
  expect(await rows("soma_holdings", ["2026-11-25"], { asset_class: "treasury" })).toEqual([]);
});

test("reporting break is part of primary dealer identity and date bounds are inclusive", async () => {
  expect(await rows("primary_dealer_series")).toHaveLength(2);
  expect(await rows("primary_dealer_series", [], { series_break: "SBN2024" })).toHaveLength(1);
  const data = await rows("primary_dealer_data", ["PDPOSGST-TOT", "SBN2024"], {
    start_date: "2026-11-25",
    end_date: "2026-12-02",
  });
  expect(data.map((r) => r.value)).toEqual([null, -456]);
  expect(data.every((r) => r.series_break === "SBN2024")).toBe(true);
});

test("repo operation totals are not duplicated by tranche details", async () => {
  const data = await rows("repo_operations", ["2026-11-01", "2026-11-30"]);
  expect(data).toHaveLength(1);
  expect(codecFor(decimal128(38, 2)).rawToCanonical(data[0]?.amount_accepted)).toBe(100000000n);
  expect(JSON.parse(String(data[0]?.details_json))).toHaveLength(1);
});

test("rejects malformed dates and unsupported filters before a network call", async () => {
  await expect(rows("soma_holdings", ["2026-02-30"])).rejects.toThrow("invalid calendar date");
  await expect(rows("soma_holdings", ["2026-12-02"], { asset_class: "stocks" })).rejects.toThrow();
  await expect(rows("repo_operations", ["2026-11-30", "2026-11-01"])).rejects.toThrow("on or before");
});

test("missing required source fields fail instead of silently dropping rows", () => {
  const bytes = new TextEncoder().encode(JSON.stringify({ soma: { holdings: [{ cusip: "123" }] } }));
  const artifact: Artifact = {
    bytes,
    url: "https://markets.newyorkfed.org/test",
    sha256: hash(bytes),
    retrievedAt: "2026-12-04T00:00:00Z",
    lastModified: null,
  };
  expect(() => parseHoldings(artifact)).toThrow("required date missing");
});
