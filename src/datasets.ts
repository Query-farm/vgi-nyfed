/** Publisher entry points reviewed 2026-12-04; source terms apply independently of the software license. */
import { type Dataset, Registry } from "./data/registry.ts";

const landingUrl = "https://www.newyorkfed.org/microeconomics/databank";
const common = {
  bank: "New York",
  landingUrl,
  termsUrl: "https://www.newyorkfed.org/privacy/termsofuse",
  attribution:
    "Federal Reserve Bank of New York, Survey of Consumer Expectations; cite the specific module and release.",
  fredCoverage: "unverified" as const,
  fredNotes:
    "FRED coverage of these specific workbook fields has not been audited. Public respondent records, questionnaires and cross-sections require the original publication; selected New York Fed series on FRED do not establish coverage of this dataset.",
  revisionPolicy:
    "Latest files can be replaced in place. Published microdata lag summaries and are not a real-time archive. Retain source bytes and SHA-256 for reproducibility.",
  notes:
    "Use the module's codebook, respondent identifier, survey wave and survey weights. Special missing codes remain unchanged. No restricted Consumer Credit Panel microdata is offered.",
};
export const DATASETS: Dataset[] = [
  {
    ...common,
    id: "sce_core",
    title: "SCE Core Survey",
    description:
      "Inflation, labor and household-finance expectations: summary charts, public microdata editions and questionnaires.",
    filePattern:
      /\/(?:frbny-sce-(?:data|public-microdata[^/]*|chartglossary|survey-core-module-public-questionnaire))\.(?:xlsx|pdf)$/i,
  },
  {
    ...common,
    id: "sce_credit_access",
    title: "SCE Credit Access",
    description: "Published credit application, rejection and discouragement aggregates and public microdata.",
    filePattern:
      /\/(?:frbny-sce-credit-access[^/]*|sce_ca_chartglossary|2015-sce-credit-access-survey-questionaire)\.(?:xlsx|pdf)$/i,
  },
  {
    ...common,
    id: "sce_household_spending",
    title: "SCE Household Spending",
    description: "Household spending expectations, public respondent data and module documentation.",
    filePattern: /\/sce[-_]household-spending[^/]*\.(?:xlsx|pdf)$/i,
  },
  {
    ...common,
    id: "sce_policy",
    title: "SCE Public Policy",
    description: "Expectations of public policy changes with public microdata and definitions.",
    filePattern: /\/sce-policy-[^/]*\.(?:xlsx|pdf)$/i,
  },
  {
    ...common,
    id: "sce_labor",
    title: "SCE Labor Market",
    description: "Labor-market experiences and expectations, summary data and public respondent records.",
    filePattern: /\/sce-labor-(?:chart[^/]*|microdata-public|questionnaire)\.(?:xlsx|pdf)$/i,
  },
  {
    ...common,
    id: "sce_housing",
    title: "SCE Housing",
    description: "Annual housing expectations, housing decisions and public microdata.",
    filePattern:
      /\/(?:frbny[-_]sce[-_]housing[^/]*|frbny-sce-survey-housing-module-public-questionnaire)\.(?:xlsx|pdf)$/i,
  },
  {
    ...common,
    id: "sce_household_finance",
    title: "SCE Household Finance",
    description: "Quarterly household-finance respondent records and codebook, with published survey definitions.",
    filePattern:
      /\/(?:sce_public_hh-finance_quarterly_microdata|sce-hh-finance-public-questionnaire[^/]*)\.(?:xlsx|pdf)$/i,
  },
  {
    ...common,
    id: "sce_job_search",
    title: "SCE Job Search",
    description: "Public historical job-search respondent records and the labor-market survey codebook.",
    filePattern: /\/(?:sce-job-search[^/]*|sce-labor-market-survey-data-codebook)\.(?:xlsx|pdf)$/i,
  },
  {
    ...common,
    id: "sce_informal_work",
    title: "SCE Informal Work",
    description: "Public microdata from the Boston Fed informal-work module of the SCE and wave questionnaires.",
    bank: "New York / Boston",
    filePattern: /\/(?:frbbos-siwp[^/]*|scesiwp[^/]*|sce[-_]siwp[^/]*|sce[-_]informal-work[^/]*)\.(?:xlsx|pdf)$/i,
  },
  {
    ...common,
    id: "household_debt",
    title: "Household Debt and Credit",
    description: "Published national, state and age aggregates from the Quarterly Report on Household Debt and Credit.",
    attribution:
      "Federal Reserve Bank of New York Consumer Credit Panel / Equifax; cite the Quarterly Report on Household Debt and Credit and its quarter.",
    filePattern: /\/(?:hhd_c_report_[^/]*|hhdc_[^/]*|area_report_by_year|report_by_age|pre2003_data)\.(?:xlsx?|pdf)$/i,
    notes:
      "Aggregates only. The underlying Equifax Consumer Credit Panel microdata is restricted and is not offered. Units, population coverage and vintage labels are in each workbook; historical columns in a current workbook may be revised.",
  },
];
export const registry = new Registry(DATASETS, ["www.newyorkfed.org", "resources.newyorkfed.org"]);
