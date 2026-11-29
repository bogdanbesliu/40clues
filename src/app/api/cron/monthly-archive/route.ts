import { NextResponse } from "next/server";
import crypto from "crypto";
import { archiveMonthlyRankings } from "@/lib/monthlyArchive";
import { getBucharestDate, getPreviousMonth } from "@/lib/dateUtils";

export const maxDuration = 60;

export async function GET(request: Request) {
  try {
    const authHeader = request.headers.get("authorization");
    const expectedSecret = process.env.CRON_SECRET;

    if (!expectedSecret) {
      console.error("Monthly archive cron failed: CRON_SECRET is not configured.");
      return NextResponse.json({ error: "Server misconfigured" }, { status: 500 });
    }

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return NextResponse.json({ error: "Unauthorized cron trigger" }, { status: 401 });
    }

    const providedSecret = authHeader.slice(7);
    const expectedBuffer = Buffer.from(expectedSecret);
    const providedBuffer = Buffer.from(providedSecret);

    if (
      expectedBuffer.length !== providedBuffer.length ||
      !crypto.timingSafeEqual(expectedBuffer, providedBuffer)
    ) {
      return NextResponse.json({ error: "Unauthorized cron trigger" }, { status: 401 });
    }

    const bucharest = getBucharestDate();
    const prevMonth = getPreviousMonth(bucharest.monthString);

    const [moviesResult, tvResult] = await Promise.all([
      archiveMonthlyRankings(prevMonth, "movies"),
      archiveMonthlyRankings(prevMonth, "tv"),
    ]);

    return NextResponse.json({
      success: true,
      month: prevMonth,
      movies: moviesResult,
      tv: tvResult,
    });
  } catch (err: unknown) {
    console.error("Monthly archive cron error:", err);
    return NextResponse.json({ error: "Monthly archive failed" }, { status: 500 });
  }
}
