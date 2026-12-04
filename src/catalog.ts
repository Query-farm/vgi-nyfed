/** Public New York Fed data, organized by source domain. */
import type { CatalogDescriptor, VgiFunction } from "@query-farm/vgi";
import { publicationSchema } from "./data/publications.ts";
import { asTable } from "./data/table.ts";
import { registry } from "./datasets.ts";
import { MARKET_FUNCTIONS, primaryDealerBreaks, somaDates } from "./markets.ts";
import { CATALOG_COMMENT, CATALOG_NAME, CATALOG_TAGS, SCHEMA_TAGS, SOURCE_URL } from "./meta.ts";

function examples(functions: VgiFunction[]) {
  return functions.flatMap((fn) => {
    const queries = fn.meta.examples ?? [];
    fn.meta.tags = { ...fn.meta.tags, "vgi.example_queries": JSON.stringify(queries) };
    return queries;
  });
}

export const CATALOG: CatalogDescriptor = {
  name: CATALOG_NAME,
  comment: CATALOG_COMMENT,
  sourceUrl: SOURCE_URL,
  tags: CATALOG_TAGS,
  schemas: [
    publicationSchema(registry, {
      dataset: "sce_core",
      file: "f3b8b0646f5b65e6b6bd",
      sheet: "Inflation expectations",
      archive: "",
      member: "",
    }),
    {
      path: ["markets"],
      comment: "New York Fed securities holdings, primary-dealer statistics and repo operations.",
      functions: MARKET_FUNCTIONS.filter((fn) => fn !== somaDates && fn !== primaryDealerBreaks),
      tables: [
        asTable(somaDates, "soma_dates", "markets", ["as_of_date"]),
        asTable(primaryDealerBreaks, "primary_dealer_breaks", "markets", ["series_break"]),
      ],
      tags: {
        ...SCHEMA_TAGS,
        "vgi.title": "Market Operations",
        "vgi.categories": JSON.stringify([
          { name: "markets", title: "Market Operations", description: "Holdings, dealers and repo operations." },
        ]),
        "vgi.example_queries": JSON.stringify(examples(MARKET_FUNCTIONS)),
      },
    },
  ],
};
