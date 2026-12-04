/**
 * Discovery metadata: the one file to edit when you rename or extend the worker.
 *
 * DuckDB, coding agents and the `vgi-lint` metadata checker all read these
 * tags. Keep every object documented and `make lint-explain` stays at 100.
 *
 * - Catalog-level tags (title, license, author, links, long description) live in
 *   `CATALOG_TAGS` below.
 * - Every function carries `objectTags(...)`: a title, a category from
 *   `SCHEMA_CATEGORIES`, search keywords, and LLM- and human-facing docs.
 */

import { field, type VgiDataType, type VgiField } from "@query-farm/vgi";

export const CATALOG_NAME = "nyfed";
export const VERSION = "0.1.0";

export const SOURCE_URL = "https://github.com/Query-farm/vgi-nyfed";

/**
 * Categories group functions in docs and agent tools. Every object's
 * `vgi.category` must name one of these.
 */
export const SCHEMA_CATEGORIES = [
  {
    name: "markets",
    title: "Market operations",
    description: "Securities holdings, primary dealers and monetary policy operations.",
  },
  {
    name: "research",
    title: "Economic research",
    description: "Published Federal Reserve survey and research datasets.",
  },
  { name: "discovery", title: "Dataset discovery", description: "Sources, access conditions and FRED coverage." },
  { name: "text", title: "Text", description: "Functions that build or transform strings." },
  { name: "generators", title: "Generators", description: "Table functions that generate rows." },
  { name: "api", title: "REST APIs", description: "Table functions that read from HTTP APIs." },
] as const;

export type Category = (typeof SCHEMA_CATEGORIES)[number]["name"];

/** Turn `"a, b, c"` into the JSON array string `vgi.keywords` requires. */
export function keywordsArray(keywords: string): string {
  return JSON.stringify(
    keywords
      .split(",")
      .map((k) => k.trim())
      .filter(Boolean),
  );
}

/** Build the standard per-object discovery tags. */
export function objectTags(opts: {
  title: string;
  category: Category;
  keywords: string;
  docLlm: string;
  docMd: string;
}): Record<string, string> {
  return {
    "vgi.title": opts.title,
    "vgi.category": opts.category,
    "vgi.keywords": keywordsArray(opts.keywords),
    "vgi.doc_llm": opts.docLlm,
    "vgi.doc_md": opts.docMd,
  };
}

/** Build an Arrow field whose `comment` shows up in DuckDB's `DESCRIBE` and agent tools. */
export function column(name: string, type: VgiDataType, comment: string, nullable = true): VgiField {
  return field(name, type, nullable, new Map([["comment", comment]]));
}

export const CATALOG_DOC_LLM =
  "Public New York Fed data for securities holdings, dealer statistics, market operations, consumer expectations and household-debt research. " +
  "Use this catalog when analysis needs security identifiers, reporting regimes, public survey records or workbook cross-sections. " +
  "Amounts in market tables use exact decimals. Published files retain original cells, weights and missing-value codes. " +
  "Rows carry source URLs, content hashes and retrieval timestamps; retrieval time is not historical availability. " +
  "No upstream API key is required. Source licensing and attribution apply separately from the software license.";
export const CATALOG_DOC_MD =
  CATALOG_DOC_LLM +
  "\n\nThe process-local download cache lasts 15 minutes and is bounded to 128 MiB. " +
  "Failed refreshes raise errors. Workbooks are inspected without evaluating formulas. " +
  "[Publisher data bank](https://www.newyorkfed.org/microeconomics/databank). " +
  "[Data terms](https://www.newyorkfed.org/privacy/termsofuse).";
export const CATALOG_COMMENT =
  "New York Fed securities holdings, primary-dealer statistics and market operations as typed SQL tables with source provenance.";
export const SCHEMA_COMMENT = CATALOG_COMMENT;
export const AGENT_TEST_TASKS = [
  { name: "holdings_dates", prompt: "Find available weekly SOMA dates." },
  { name: "dealer_series", prompt: "List primary-dealer series in reporting regime SBN2024." },
  {
    name: "dealer_positions",
    prompt: "Read total Treasury positions for primary dealers during November 2026 under SBN2024.",
  },
  { name: "public_datasets", prompt: "List available public survey datasets and their FRED coverage." },
  { name: "public_files", prompt: "Find the public files for the core Survey of Consumer Expectations." },
  { name: "survey_sheets", prompt: "Inspect the sheets in the SCE summary workbook." },
  { name: "survey_columns", prompt: "Inspect the column labels of the SCE inflation expectations sheet." },
  { name: "survey_records", prompt: "Preview five unmodified rows of SCE inflation expectations." },
  { name: "survey_cells", prompt: "Inspect the title and header rows of the SCE inflation expectations workbook." },

  {
    name: "treasury_holdings",
    prompt:
      "Using the New York Fed worker, total Treasury par holdings by security type for the December 2, 2026 snapshot.",
  },
  { name: "dealer_regimes", prompt: "List the primary-dealer reporting regimes and their date bounds, oldest first." },
  { name: "repo_funding", prompt: "Total accepted repo and reverse-repo dollars separately for November 2026." },
];
export const CATALOG_TAGS: Record<string, string> = {
  "vgi.title": "New York Fed",
  "vgi.subtitle": "Securities holdings, dealer statistics and market operations from the New York Fed.",
  "vgi.doc_llm": CATALOG_DOC_LLM,
  "vgi.doc_md": CATALOG_DOC_MD,
  "vgi.source_url": SOURCE_URL,
  "vgi.icon_url": "https://query.farm/media-kit/products/vgi/vgi-logo.png",
  "vgi.license": "0BSD",
  "vgi.author": "Query.Farm",
  "vgi.copyright": "Copyright 2026 Query.Farm LLC",
  "vgi.keywords": keywordsArray(
    "Federal Reserve, New York Fed, SOMA, primary dealers, repo, securities, economics, DuckDB",
  ),
  "vgi.support_contact": `${SOURCE_URL}/issues`,
  "vgi.support_policy_url": `${SOURCE_URL}#support`,
  "vgi.agent_test_tasks": JSON.stringify(AGENT_TEST_TASKS),
};
export const SCHEMA_TAGS: Record<string, string> = {
  "vgi.title": "New York Fed",
  domain: "economics",
  "vgi.keywords": keywordsArray("SOMA, Treasury, primary dealer, Federal Reserve, repo, monetary policy"),
  "vgi.doc_llm": CATALOG_DOC_LLM,
  "vgi.doc_md": CATALOG_DOC_MD,
  "vgi.categories": JSON.stringify(SCHEMA_CATEGORIES),
};
