import { createClient } from "@supabase/supabase-js";
import { getBucharestDate, getPreviousMonth, getMonthDateRange } from "./dateUtils";

function getAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
  return createClient(url, key, {
    auth: { persistSession: false },
  });
}

function getIgnoredUserIds(): string[] {
  return (process.env.IGNORED_LEADERBOARD_USER_IDS || "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
}

/**
 * Computes and archives the final rankings of a completed month into `monthly_rankings`.
 * Idempotent: Skips if the month and category have already been archived unless force is true.
 */
export async function archiveMonthlyRankings(
  monthString: string,
  category: "movies" | "tv" = "movies",
  force = false
): Promise<{ success: boolean; count: number; message: string }> {
  const db = getAdminClient();
  const range = getMonthDateRange(monthString);
  const ignoredIds = getIgnoredUserIds();

  // 1. Check if already archived
  if (!force) {
    const { data: existing, error: checkErr } = await db
      .from("monthly_rankings")
      .select("id")
      .eq("month", monthString)
      .eq("category", category)
      .limit(1);

    if (!checkErr && existing && existing.length > 0) {
      return {
        success: true,
        count: existing.length,
        message: `Month ${monthString} (${category}) is already archived.`,
      };
    }
  }

  // 2. Fetch scores from the corresponding table
  const tableName = category === "tv" ? "daily_scores_tv" : "daily_scores";
  const { data: rows, error: fetchErr } = await db
    .from(tableName)
    .select("user_id, score, clues_used, game_date")
    .not("user_id", "is", null)
    .gte("game_date", range.start)
    .lte("game_date", range.end)
    .limit(10000);

  if (fetchErr) {
    console.error(`Error fetching scores for ${monthString} (${category}):`, fetchErr.message);
    return { success: false, count: 0, message: fetchErr.message };
  }

  if (!rows || rows.length === 0) {
    return {
      success: true,
      count: 0,
      message: `No scores recorded for ${monthString} (${category}).`,
    };
  }

  // 3. Aggregate by user_id
  const userMap = new Map<
    string,
    {
      userId: string;
      finalScore: number;
      cluesUsed: number;
      gamesPlayed: number;
    }
  >();

  for (const r of rows) {
    if (!r.user_id || ignoredIds.includes(r.user_id.toLowerCase())) continue;

    const existing = userMap.get(r.user_id);
    if (!existing) {
      userMap.set(r.user_id, {
        userId: r.user_id,
        finalScore: r.score || 0,
        cluesUsed: r.clues_used || 0,
        gamesPlayed: 1,
      });
    } else {
      existing.finalScore += r.score || 0;
      existing.cluesUsed += r.clues_used || 0;
      existing.gamesPlayed += 1;
    }
  }

  // 4. Sort and assign ranks: Highest score first, lowest clues used as tie-breaker
  const sortedUsers = Array.from(userMap.values())
    .filter((u) => u.finalScore > 0)
    .sort((a, b) => b.finalScore - a.finalScore || a.cluesUsed - b.cluesUsed);

  if (sortedUsers.length === 0) {
    return {
      success: true,
      count: 0,
      message: `No eligible users found for ${monthString} (${category}).`,
    };
  }

  const entriesToInsert = sortedUsers.map((u, index) => ({
    user_id: u.userId,
    month: monthString,
    category,
    final_score: u.finalScore,
    final_rank: index + 1,
    games_played: u.gamesPlayed,
  }));

  // 5. Upsert into monthly_rankings
  const { error: insertErr } = await db.from("monthly_rankings").upsert(entriesToInsert, {
    onConflict: "user_id,month,category",
  });

  if (insertErr) {
    console.error(`Error archiving monthly rankings for ${monthString}:`, insertErr.message);
    return { success: false, count: 0, message: insertErr.message };
  }

  return {
    success: true,
    count: entriesToInsert.length,
    message: `Archived ${entriesToInsert.length} user rankings for ${monthString} (${category}).`,
  };
}

/**
 * Ensures the previous month is archived for both movies and tv series.
 * Safe to call on-demand or during scheduled cron jobs.
 */
export async function ensurePreviousMonthArchived(): Promise<void> {
  try {
    const { monthString } = getBucharestDate();
    const prevMonth = getPreviousMonth(monthString);

    await Promise.allSettled([
      archiveMonthlyRankings(prevMonth, "movies"),
      archiveMonthlyRankings(prevMonth, "tv"),
    ]);
  } catch (err) {
    console.error("ensurePreviousMonthArchived error:", err);
  }
}
