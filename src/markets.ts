/** New York Fed's documented Markets Data API, preserving source reporting breaks. */
import { bool, dateDay, decimal128, float64, utf8 } from "@query-farm/vgi";
import { type Artifact, jsonArtifact, provenance, SourceClient } from "./data/source.ts";
import { type Column, PROVENANCE, type Row, rowsFunction } from "./data/table.ts";
import { array, date, dateRange, decimal, isoDate, number, object, text } from "./data/values.ts";

export const MARKETS_BASE = "https://markets.newyorkfed.org/api";
export const sources = new SourceClient({
  hosts: ["markets.newyorkfed.org", "www.newyorkfed.org", "resources.newyorkfed.org"],
  fixtureDirectory: process.env.FED_FIXTURE_DIR,
});

const stringColumn = (name: string, description: string, nullable = true): Column => ({
  name,
  description,
  nullable,
  type: utf8(),
  sql: "VARCHAR",
});
const dateColumn = (name: string, description: string, nullable = true): Column => ({
  name,
  description,
  nullable,
  type: dateDay(),
  sql: "DATE",
});
const numericColumn = (name: string, description: string): Column => ({
  name,
  description,
  type: float64(),
  sql: "DOUBLE",
});
const moneyColumn = (name: string, description: string): Column => ({
  name,
  description,
  type: decimal128(38, 2),
  sql: "DECIMAL(38,2)",
});

export function records(artifact: Artifact, container: string, key: string): Record<string, unknown>[] {
  const root = object(jsonArtifact(artifact), artifact.url);
  const group = object(root[container], `${artifact.url}.${container}`);
  return array(group[key], `${artifact.url}.${container}.${key}`).map((row) => object(row, key));
}

export const somaDates = rowsFunction({
  name: "soma_dates",
  title: "SOMA Holdings Dates",
  category: "markets",
  description: "List the published weekly SOMA holdings snapshot dates.",
  docs: "Returns available as-of dates for System Open Market Account holdings. These dates describe holdings snapshots, not retrieval timestamps. No API key is needed. Use a returned date in soma_holdings().",
  keywords: "SOMA, holdings, snapshots, release dates, Federal Reserve",
  columns: [dateColumn("as_of_date", "Date of the publisher's holdings snapshot.", false), ...PROVENANCE],
  load: async () => {
    const artifact = await sources.get(`${MARKETS_BASE}/soma/asofdates/list.json`);
    const root = object(jsonArtifact(artifact), "SOMA dates");
    return array(object(root.soma, "soma").asOfDates, "asOfDates").map((value) => ({
      as_of_date: date(value, "asOfDates", true),
      ...provenance(artifact),
    }));
  },
  examples: [
    {
      sql: "SELECT max(as_of_date) AS latest_snapshot FROM nyfed.markets.soma_dates",
      description: "Find the latest available SOMA holdings date",
    },
  ],
});

export const HOLDINGS_COLUMNS: Column[] = [
  dateColumn("as_of_date", "Date of the holdings snapshot.", false),
  stringColumn("cusip", "Published security identifier; retain as text including leading zeros.", false),
  stringColumn("security_type", "Source security class, including Bills, Notes and Bonds, MBS or Agency Debts.", false),
  dateColumn("maturity_date", "Security maturity date when published."),
  stringColumn("issuer", "Agency issuer when provided."),
  numericColumn("coupon_percent", "Coupon rate in percent, not a fraction."),
  numericColumn("spread", "Floating-rate spread as published; consult source definitions for units."),
  moneyColumn("par_value", "Par value in US dollars; null for MBS records published as current face value."),
  moneyColumn("current_face_value", "Current face value in US dollars for mortgage-backed securities."),
  moneyColumn("inflation_compensation", "Inflation compensation in US dollars for inflation-protected securities."),
  numericColumn("share_outstanding", "Source percentOutstanding value as a fraction: 0.05 means 5 percent."),
  moneyColumn("change_prior_week", "Change from the preceding weekly snapshot in US dollars."),
  moneyColumn("change_prior_year", "Change from the preceding year in US dollars."),
  stringColumn("security_description", "Source description of a mortgage-backed security."),
  stringColumn("term", "Mortgage term, when present."),
  {
    name: "is_aggregated",
    type: bool,
    sql: "BOOLEAN",
    description: "Whether the publisher marks this holding as aggregated; null when unspecified.",
  },
  ...PROVENANCE,
];

export function parseHoldings(artifact: Artifact): Row[] {
  return records(artifact, "soma", "holdings").map((r) => {
    if (r.isAggregated !== undefined && !["Y", "N", ""].includes(String(r.isAggregated)))
      throw new Error("Unexpected SOMA isAggregated flag");
    return {
      as_of_date: date(r.asOfDate, "asOfDate", true),
      cusip: text(r.cusip, "cusip", true),
      security_type: text(r.securityType, "securityType", true),
      maturity_date: date(r.maturityDate, "maturityDate"),
      issuer: text(r.issuer, "issuer"),
      coupon_percent: number(r.coupon, "coupon"),
      spread: number(r.spread, "spread"),
      par_value: decimal(r.parValue, "parValue"),
      current_face_value: decimal(r.currentFaceValue, "currentFaceValue"),
      inflation_compensation: decimal(r.inflationCompensation, "inflationCompensation"),
      share_outstanding: number(r.percentOutstanding, "percentOutstanding"),
      change_prior_week: decimal(r.changeFromPriorWeek, "changeFromPriorWeek"),
      change_prior_year: decimal(r.changeFromPriorYear, "changeFromPriorYear"),
      security_description: text(r.securityDescription, "securityDescription"),
      term: text(r.term, "term"),
      is_aggregated: r.isAggregated === "Y" ? true : r.isAggregated === "N" ? false : null,
      ...provenance(artifact),
    };
  });
}

export const somaHoldings = rowsFunction<{ as_of: string; asset_class: string }>({
  name: "soma_holdings",
  title: "SOMA Securities Holdings",
  category: "markets",
  description: "Read CUSIP-level Treasury and agency SOMA holdings for a published snapshot date.",
  docs: "as_of is a required YYYY-MM-DD snapshot date from soma_dates; asset_class is named and defaults to all (also treasury or agency). Agency includes agency debt, MBS and CMBS. Money is exact `DECIMAL(38,2)` US dollars. share_outstanding is a fraction. Missing source values remain NULL. An unavailable date is not silently changed to another date. Retrieval provenance is appended to every row.",
  keywords: "SOMA, CUSIP, Treasury, Federal Reserve balance sheet, MBS, securities, holdings",
  args: { as_of: utf8(), asset_class: utf8() },
  argDefaults: { asset_class: "all" },
  argDocs: {
    as_of: "Required holdings snapshot date in YYYY-MM-DD format.",
    asset_class: "all, treasury or agency; defaults to all.",
  },
  argConstraints: { asset_class: { choices: ["all", "treasury", "agency"] } },
  validate: (args) => {
    isoDate(args.as_of, "as_of");
  },
  columns: HOLDINGS_COLUMNS,
  load: async (args) => {
    const groups =
      args.asset_class === "all" ? ["tsy", "agency"] : [args.asset_class === "treasury" ? "tsy" : "agency"];
    const rows: Row[] = [];
    for (const group of groups) {
      const artifact = await sources.get(`${MARKETS_BASE}/soma/${group}/get/asof/${args.as_of}.json`);
      const parsed = parseHoldings(artifact);
      for (const row of parsed)
        if ((row.as_of_date as Date).toISOString().slice(0, 10) !== args.as_of)
          throw new Error("SOMA returned a different snapshot date");
      rows.push(...parsed);
    }
    return rows;
  },
  examples: [
    {
      sql: "SELECT security_type, sum(par_value) AS par_dollars FROM nyfed.markets.soma_holdings('2026-12-02', asset_class := 'treasury') GROUP BY security_type ORDER BY security_type",
      description: "Treasury holdings by security class at a fixed snapshot",
    },
  ],
});

export const primaryDealerSeries = rowsFunction<{ series_break: string }>({
  name: "primary_dealer_series",
  title: "Primary Dealer Series Directory",
  category: "markets",
  description: "Discover primary-dealer series identifiers and their reporting-definition regimes.",
  docs: "List keyid, description and seriesbreak from the New York Fed. A series identifier can recur under different reporting definitions. series_break is an optional named filter; an empty string returns all regimes. Pass both series_id and series_break to primary_dealer_data(). Units are defined by the publisher's reporting instructions, not inferred from the identifier.",
  keywords: "primary dealer, positions, financing, transactions, reporting breaks, series directory",
  args: { series_break: utf8() },
  argDefaults: { series_break: "" },
  argDocs: { series_break: "Optional exact reporting-regime identifier; empty returns all." },
  columns: [
    stringColumn("series_id", "Source keyid used when requesting observations.", false),
    stringColumn("series_break", "Reporting-definition regime; part of the series identity.", false),
    stringColumn("description", "Source series description.", false),
    ...PROVENANCE,
  ],
  load: async (args) => {
    const artifact = await sources.get(`${MARKETS_BASE}/pd/list/timeseries.json`);
    return records(artifact, "pd", "timeseries")
      .filter((r) => !args.series_break || r.seriesbreak === args.series_break)
      .map((r) => ({
        series_id: text(r.keyid, "keyid", true),
        series_break: text(r.seriesbreak, "seriesbreak", true),
        description: text(r.description, "description", true),
        ...provenance(artifact),
      }));
  },
  examples: [
    {
      sql: "SELECT series_id, description FROM nyfed.markets.primary_dealer_series(series_break := 'SBN2024') WHERE description ILIKE '%Treasury%' ORDER BY series_id",
      description: "Find Treasury series under the current reporting definitions",
    },
  ],
});

export const primaryDealerBreaks = rowsFunction({
  name: "primary_dealer_breaks",
  title: "Primary Dealer Reporting Breaks",
  category: "markets",
  description: "List reporting-regime date ranges for primary-dealer statistics.",
  docs: "Returns the publisher's inclusive start and end dates and labels for each reporting regime. A far-future end date denotes an open regime. Do not splice regimes without checking their definitions.",
  keywords: "primary dealer, reporting regime, methodology, structural breaks",
  columns: [
    stringColumn("series_break", "Reporting regime identifier.", false),
    stringColumn("label", "Publisher label.", false),
    dateColumn("start_date", "First date of the regime.", false),
    dateColumn("end_date", "Last date, or 9999-12-31 for an open regime.", false),
    ...PROVENANCE,
  ],
  load: async () => {
    const artifact = await sources.get(`${MARKETS_BASE}/pd/list/seriesbreaks.json`);
    return records(artifact, "pd", "seriesbreaks").map((r) => ({
      series_break: text(r.seriesbreak, "seriesbreak", true),
      label: text(r.label, "label", true),
      start_date: date(r.startdate, "startdate", true),
      end_date: date(r.enddate, "enddate", true),
      ...provenance(artifact),
    }));
  },
  examples: [
    {
      sql: "SELECT series_break, start_date, end_date FROM nyfed.markets.primary_dealer_breaks ORDER BY start_date",
      description: "Inspect the historical reporting regimes",
    },
  ],
});

interface PeriodArgs {
  start_date: string;
  end_date: string;
}
const periodArgs = { start_date: utf8(), end_date: utf8() };
const periodDocs = {
  start_date: "Inclusive first observation date, YYYY-MM-DD.",
  end_date: "Inclusive last observation date, YYYY-MM-DD.",
};

export const primaryDealerData = rowsFunction<PeriodArgs & { series_id: string; series_break: string }>({
  name: "primary_dealer_data",
  title: "Primary Dealer Observations",
  category: "markets",
  description: "Read primary-dealer observations within one explicit reporting regime.",
  docs: "series_id and series_break are required positional arguments discovered through primary_dealer_series(). start_date and end_date are named inclusive bounds, defaulting to the full history. The API returns a regime's full series; date filtering is local. value retains the source unit; consult the reporting instructions before combining series. Missing values remain NULL.",
  keywords: "primary dealers, observations, positions, financing, transactions, Federal Reserve",
  args: { series_id: utf8(), series_break: utf8(), ...periodArgs },
  argDefaults: { start_date: "1900-01-01", end_date: "9999-12-31" },
  argDocs: {
    series_id: "Exact keyid from primary_dealer_series().",
    series_break: "Required reporting regime from primary_dealer_breaks.",
    ...periodDocs,
  },
  argConstraints: { series_id: { pattern: "^[A-Za-z0-9-]+$" }, series_break: { pattern: "^SB[A-Z0-9]+$" } },
  validate: (a) => dateRange(a.start_date, a.end_date),
  columns: [
    stringColumn("series_id", "Source series identifier.", false),
    stringColumn("series_break", "Requested reporting regime.", false),
    dateColumn("observation_date", "Source as-of date of the observation.", false),
    numericColumn("value", "Observation in the publisher's series-specific unit."),
    ...PROVENANCE,
  ],
  load: async (a) => {
    const artifact = await sources.get(
      `${MARKETS_BASE}/pd/get/${encodeURIComponent(a.series_break)}/timeseries/${encodeURIComponent(a.series_id)}.json`,
    );
    return records(artifact, "pd", "timeseries")
      .filter((r) => {
        const day = isoDate(r.asofdate, "asofdate");
        return day >= a.start_date && day <= a.end_date;
      })
      .map((r) => {
        if (r.keyid !== a.series_id)
          throw new Error("Primary dealer response contained an unexpected series identifier");
        return {
          series_id: a.series_id,
          series_break: a.series_break,
          observation_date: date(r.asofdate, "asofdate", true),
          value: number(r.value, "value"),
          ...provenance(artifact),
        };
      });
  },
  examples: [
    {
      sql: "SELECT observation_date, value FROM nyfed.markets.primary_dealer_data('PDPOSGST-TOT', 'SBN2024', start_date := '2026-01-01', end_date := '2026-11-30') ORDER BY observation_date",
      description: "Inspect Treasury positions within a single reporting regime",
    },
  ],
});

export const repoOperations = rowsFunction<PeriodArgs & { operation_type: string }>({
  name: "repo_operations",
  title: "Repo and Reverse Repo Operations",
  category: "markets",
  description: "Read repo and reverse-repo operation results with exact dollar totals.",
  docs: "start_date and end_date are required positional YYYY-MM-DD dates. operation_type is a named filter: all, Repo or Reverse Repo. Filters are sent to the publisher. One row represents one operation; detail tranches remain available in details_json without duplicating the operation total. Monetary totals are exact `DECIMAL(38,2)` US dollars. Source lastUpdated is kept as text because its timezone is not declared by the payload.",
  keywords: "repo, reverse repo, open market operations, monetary policy, liquidity",
  args: { ...periodArgs, operation_type: utf8() },
  argDefaults: { operation_type: "all" },
  argDocs: { ...periodDocs, operation_type: "all, Repo or Reverse Repo; defaults to all." },
  argConstraints: { operation_type: { choices: ["all", "Repo", "Reverse Repo"] } },
  validate: (a) => dateRange(a.start_date, a.end_date),
  columns: [
    stringColumn("operation_id", "Publisher operation identifier.", false),
    dateColumn("operation_date", "Date of the operation.", false),
    dateColumn("settlement_date", "Settlement date."),
    dateColumn("maturity_date", "Maturity date."),
    stringColumn("operation_type", "Repo or Reverse Repo.", false),
    stringColumn("method", "Auction or allotment method."),
    stringColumn("term", "Source term description."),
    moneyColumn("amount_submitted", "Total submitted in US dollars."),
    moneyColumn("amount_accepted", "Total accepted in US dollars."),
    stringColumn("last_updated", "Source update text; timezone unspecified."),
    stringColumn("details_json", "Security-type tranches as source JSON, retaining tranche rates and amounts.", false),
    ...PROVENANCE,
  ],
  load: async (a) => {
    const query = new URLSearchParams({ startDate: a.start_date, endDate: a.end_date });
    if (a.operation_type !== "all") query.set("operationTypes", a.operation_type);
    const artifact = await sources.get(`${MARKETS_BASE}/rp/results/search.json?${query}`);
    return records(artifact, "repo", "operations").map((r) => ({
      operation_id: text(r.operationId, "operationId", true),
      operation_date: date(r.operationDate, "operationDate", true),
      settlement_date: date(r.settlementDate, "settlementDate"),
      maturity_date: date(r.maturityDate, "maturityDate"),
      operation_type: text(r.operationType, "operationType", true),
      method: text(r.operationMethod, "operationMethod"),
      term: text(r.term, "term"),
      amount_submitted: decimal(r.totalAmtSubmitted, "totalAmtSubmitted"),
      amount_accepted: decimal(r.totalAmtAccepted, "totalAmtAccepted"),
      last_updated: text(r.lastUpdated, "lastUpdated"),
      details_json: JSON.stringify(array(r.details ?? [], "details")),
      ...provenance(artifact),
    }));
  },
  examples: [
    {
      sql: "SELECT operation_type, sum(amount_accepted) AS accepted_dollars FROM nyfed.markets.repo_operations('2026-11-01', '2026-11-30') GROUP BY operation_type ORDER BY operation_type",
      description: "Summarize accepted funding by operation type",
    },
  ],
});

export const MARKET_FUNCTIONS = [
  somaDates,
  somaHoldings,
  primaryDealerSeries,
  primaryDealerBreaks,
  primaryDealerData,
  repoOperations,
];
