import { archiveMonthlyRankings } from "../src/lib/monthlyArchive";
import { getBucharestDate, getPreviousMonth } from "../src/lib/dateUtils";

async function main() {
  const args = process.argv.slice(2);
  const monthArg = args.find((a) => a.startsWith("--month="))?.split("=")[1];
  const categoryArg = args.find((a) => a.startsWith("--category="))?.split("=")[1] as
    | "movies"
    | "tv"
    | undefined;
  const force = args.includes("--force");

  const bucharest = getBucharestDate();
  const targetMonth = monthArg || getPreviousMonth(bucharest.monthString);

  console.log(`[Monthly Archive] Processing month: ${targetMonth}`);

  const categories: Array<"movies" | "tv"> = categoryArg ? [categoryArg] : ["movies", "tv"];

  for (const cat of categories) {
    console.log(`[Monthly Archive] Archiving ${cat}...`);
    const res = await archiveMonthlyRankings(targetMonth, cat, force);
    console.log(`[Monthly Archive] ${cat} result:`, res);
  }

  console.log("[Monthly Archive] Completed successfully.");
}

main().catch((err) => {
  console.error("[Monthly Archive] Fatal error:", err);
  process.exit(1);
});
