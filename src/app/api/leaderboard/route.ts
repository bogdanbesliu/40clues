import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { getBucharestDate, getBucharestTodayString, getMonthDateRange } from "@/lib/dateUtils";

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const MONTH_REGEX = /^\d{4}-\d{2}$/;

function getIgnoredConfig() {
  const envNames = (process.env.IGNORED_LEADERBOARD_USERS || "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);

  const envIds = (process.env.IGNORED_LEADERBOARD_USER_IDS || "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);

  return {
    names: Array.from(new Set(envNames)),
    ids: Array.from(new Set(envIds)),
  };
}

function isIgnoredUser(name?: string | null, userId?: string | null): boolean {
  const { names, ids } = getIgnoredConfig();

  if (userId && ids.includes(userId.toLowerCase())) {
    return true;
  }

  if (name) {
    const trimmed = name.trim().toLowerCase();
    // Use exact match to avoid filtering out innocent users with similar names
    if (names.includes(trimmed)) {
      return true;
    }
  }

  return false;
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const type = searchParams.get("type") || "daily";
  const dateParam = searchParams.get("date");
  const today = getBucharestTodayString();
  const date = (dateParam && DATE_REGEX.test(dateParam)) ? dateParam : today;

  try {
    if (type === "global" || type === "monthly") {
      // Monthly Leaderboard: Top registered users for the active month (resets on 1st of month at 00:00 Europe/Bucharest).
      // Daily streaks remain permanent on user profiles.
      const bucharest = getBucharestDate();
      const monthParam = searchParams.get("month");
      const targetMonth = monthParam && MONTH_REGEX.test(monthParam) ? monthParam : bucharest.monthString;
      const range = getMonthDateRange(targetMonth);

      const { data: monthScores, error } = await supabase
        .from("daily_scores")
        .select(`
          user_id,
          score,
          clues_used,
          game_date,
          profiles (
            id,
            display_name,
            avatar_url,
            current_streak
          )
        `)
        .not("user_id", "is", null)
        .gte("game_date", range.start)
        .lte("game_date", range.end)
        .limit(5000);

      if (error) {
        console.error("Leaderboard monthly query error:", error.message);
        return NextResponse.json({ error: "Failed to load leaderboard" }, { status: 500 });
      }

      // Aggregate user scores and stats for the month
      const userMap = new Map<
        string,
        {
          userId: string;
          score: number;
          cluesUsed: number;
          gamesPlayed: number;
          streak: number;
          displayName: string;
          avatarUrl: string | null;
        }
      >();

      for (const entry of monthScores || []) {
        if (!entry.user_id) continue;
        const profile = Array.isArray(entry.profiles) ? entry.profiles[0] : entry.profiles;
        const existing = userMap.get(entry.user_id);

        if (!existing) {
          userMap.set(entry.user_id, {
            userId: entry.user_id,
            score: entry.score || 0,
            cluesUsed: entry.clues_used || 0,
            gamesPlayed: 1,
            streak: profile?.current_streak || 0,
            displayName: profile?.display_name || "Detective",
            avatarUrl: profile?.avatar_url || null,
          });
        } else {
          existing.score += entry.score || 0;
          existing.cluesUsed += entry.clues_used || 0;
          existing.gamesPlayed += 1;
          if (profile?.current_streak && profile.current_streak > existing.streak) {
            existing.streak = profile.current_streak;
          }
        }
      }

      const filtered = Array.from(userMap.values())
        .filter((p) => !isIgnoredUser(p.displayName, p.userId) && p.score > 0)
        .sort((a, b) => b.score - a.score || a.cluesUsed - b.cluesUsed)
        .slice(0, 20);

      const formatted = filtered.map((p) => ({
        user_id: p.userId,
        score: p.score,
        clues_used: p.cluesUsed,
        games_played: p.gamesPlayed,
        streak: p.streak,
        profiles: {
          display_name: p.displayName,
          avatar_url: p.avatarUrl,
        },
      }));

      return NextResponse.json({
        leaderboard: formatted,
        month: targetMonth,
        isFirstDayOfMonth: bucharest.isFirstDayOfMonth,
      });
    }

    // Daily Leaderboard: Top scores for date (both authenticated and guests)
    const { data: dailyTop, error } = await supabase
      .from("daily_scores")
      .select(`
        user_id,
        score,
        clues_used,
        anon_name,
        created_at,
        profiles (
          display_name,
          avatar_url
        )
      `)
      .eq("game_date", date)
      .order("score", { ascending: false })
      .order("clues_used", { ascending: true })
      .order("created_at", { ascending: true })
      .limit(50);

    if (error) {
      console.error("Leaderboard daily query error:", error.message);
      return NextResponse.json({ error: "Failed to load leaderboard" }, { status: 500 });
    }

    const filteredDaily = (dailyTop || [])
      .filter((entry) => {
        const profile = Array.isArray(entry.profiles) ? entry.profiles[0] : entry.profiles;
        return (
          !isIgnoredUser(entry.anon_name, entry.user_id) &&
          !isIgnoredUser(profile?.display_name, entry.user_id)
        );
      })
      .slice(0, 20);

    return NextResponse.json({ leaderboard: filteredDaily });
  } catch (err: any) {
    console.error("Leaderboard GET error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
