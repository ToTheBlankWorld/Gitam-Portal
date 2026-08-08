import { NextRequest, NextResponse } from "next/server";
import { createInsForgeServiceClient } from "@/lib/insforge/server";

/**
 * Admin API endpoint for search analytics.
 *
 * GET: Day / week / month aggregates of search_history, plus a day-wise report
 * of which registration numbers were looked up and by whom.
 *
 * All bucketing is done in IST (UTC+5:30) because that is the timezone the
 * admins read these reports in - a search at 02:00 IST must land on the IST day,
 * not the previous UTC day. Buckets are calendar aligned: "week" is Mon-Sun,
 * "month" is the calendar month.
 *
 * Requires admin/owner role.
 */

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

/** Shifts a UTC instant so its UTC fields read as IST wall-clock fields. */
function toIST(value: string): Date {
  return new Date(new Date(value).getTime() + IST_OFFSET_MS);
}

function dayKey(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function monthKey(d: Date): string {
  return d.toISOString().slice(0, 7);
}

/** Midnight of the given IST date. */
function startOfDay(d: Date): Date {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

/** Monday-start week containing the given IST date. */
function startOfWeek(d: Date): Date {
  const s = startOfDay(d);
  const mondayIndex = (s.getUTCDay() + 6) % 7;
  s.setUTCDate(s.getUTCDate() - mondayIndex);
  return s;
}

function addDays(d: Date, days: number): Date {
  const next = new Date(d);
  next.setUTCDate(next.getUTCDate() + days);
  return next;
}

function addMonths(d: Date, months: number): Date {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + months, 1));
}

function fmt(d: Date, options: Intl.DateTimeFormatOptions): string {
  return d.toLocaleDateString("en-US", { timeZone: "UTC", ...options });
}

interface SearchRow {
  id: string;
  user_email: string;
  searched_reg_no: string;
  searched_name: string | null;
  created_at: string;
}

/** A search row with its IST timestamp already resolved. */
interface Entry extends SearchRow {
  ist: Date;
  dayKey: string;
}

interface Bucket {
  key: string;
  label: string;
  count: number;
  uniqueUsers: number;
  /** Backing set, stripped before the response is serialised. */
  users?: Set<string>;
}

function finalizeBuckets(buckets: Bucket[]) {
  return buckets.map(({ users, ...rest }) => ({
    ...rest,
    uniqueUsers: users ? users.size : rest.uniqueUsers,
  }));
}

/** Aggregates one calendar window into totals plus the top reg numbers / users. */
function summarise(
  entries: Entry[],
  label: string,
  from: Date,
  to: Date,
  nameOf: (email: string) => string | undefined
) {
  const inWindow = entries.filter((e) => e.ist >= from && e.ist < to);

  const regMap = new Map<
    string,
    { reg_no: string; searched_name?: string; count: number; searchers: string[]; last_at: string }
  >();
  const userMap = new Map<
    string,
    { user_email: string; full_name?: string; count: number; last_at: string }
  >();

  for (const e of inWindow) {
    const reg = regMap.get(e.searched_reg_no);
    if (reg) {
      reg.count += 1;
      if (!reg.searchers.includes(e.user_email)) reg.searchers.push(e.user_email);
      if (e.created_at > reg.last_at) reg.last_at = e.created_at;
      if (!reg.searched_name && e.searched_name) reg.searched_name = e.searched_name;
    } else {
      regMap.set(e.searched_reg_no, {
        reg_no: e.searched_reg_no,
        searched_name: e.searched_name || undefined,
        count: 1,
        searchers: [e.user_email],
        last_at: e.created_at,
      });
    }

    const user = userMap.get(e.user_email);
    if (user) {
      user.count += 1;
      if (e.created_at > user.last_at) user.last_at = e.created_at;
    } else {
      userMap.set(e.user_email, {
        user_email: e.user_email,
        full_name: nameOf(e.user_email),
        count: 1,
        last_at: e.created_at,
      });
    }
  }

  return {
    label,
    from: from.toISOString().slice(0, 19),
    to: to.toISOString().slice(0, 19),
    total: inWindow.length,
    uniqueUsers: userMap.size,
    uniqueRegNos: regMap.size,
    topRegNos: Array.from(regMap.values())
      .sort((a, b) => b.count - a.count || b.last_at.localeCompare(a.last_at))
      .slice(0, 25),
    topUsers: Array.from(userMap.values())
      .sort((a, b) => b.count - a.count || b.last_at.localeCompare(a.last_at))
      .slice(0, 25),
  };
}

export async function GET(request: NextRequest) {
  try {
    const userEmail = request.headers.get("x-user-email") || "";

    if (!userEmail) {
      return NextResponse.json({ error: "Unauthorized: Not logged in" }, { status: 401 });
    }

    const insforge = createInsForgeServiceClient();

    const { data: requester } = await insforge.database
      .from("users")
      .select("role")
      .eq("email", userEmail)
      .maybeSingle();

    const role = requester?.role || null;
    if (role !== "admin" && role !== "owner") {
      return NextResponse.json(
        { error: `Forbidden: Admin/Owner role required. Current role: ${role || "none"}` },
        { status: 403 }
      );
    }

    // "Now" in IST wall-clock terms, so every bucket boundary below is IST.
    const nowIST = new Date(Date.now() + IST_OFFSET_MS);
    const todayIST = startOfDay(nowIST);

    // Window we pull rows for: start of the month 11 months back, so the 12
    // monthly buckets are all complete. Older rows only feed the all-time count.
    const windowStartIST = addMonths(todayIST, -11);
    const windowStartUTC = new Date(windowStartIST.getTime() - IST_OFFSET_MS);

    // All-time count without dragging every row over the wire.
    const { count: allTimeCount } = await insforge.database
      .from("search_history")
      .select("id", { count: "exact", head: true });

    // Paginate - PostgREST caps rows per response, so keep asking until short.
    const PAGE = 1000;
    const rows: SearchRow[] = [];
    for (let page = 0; page < 100; page++) {
      const { data, error } = (await insforge.database
        .from("search_history")
        .select("id, user_email, searched_reg_no, searched_name, created_at")
        .gte("created_at", windowStartUTC.toISOString())
        .order("created_at", { ascending: false })
        .range(page * PAGE, page * PAGE + PAGE - 1)) as any as {
        data: SearchRow[] | null;
        error: any;
      };

      if (error) {
        console.error("[Admin Search Analytics] Error fetching searches:", error);
        return NextResponse.json(
          { error: "Failed to fetch search data", details: error.message },
          { status: 500 }
        );
      }

      const batch = data || [];
      rows.push(...batch);
      if (batch.length < PAGE) break;
    }

    // Resolve display names for the emails we actually saw.
    const uniqueEmails = [...new Set(rows.map((r) => r.user_email))];
    const nameMap = new Map<string, string>();
    for (let i = 0; i < uniqueEmails.length; i += 50) {
      const batch = uniqueEmails.slice(i, i + 50);
      const { data, error } = await insforge.database
        .from("users")
        .select("email, full_name")
        .in("email", batch);

      if (error) {
        console.error("[Admin Search Analytics] Error fetching user names:", error);
        continue; // names are cosmetic - keep going
      }
      for (const u of (data || []) as Array<{ email: string; full_name?: string }>) {
        if (u.full_name) nameMap.set(u.email, u.full_name);
      }
    }
    const nameOf = (email: string) => nameMap.get(email);

    const entries: Entry[] = rows.map((r) => {
      const ist = toIST(r.created_at);
      return { ...r, ist, dayKey: dayKey(ist) };
    });

    // ---- Daily series: last 30 IST days, oldest first ----
    const dailyBuckets = new Map<string, Bucket>();
    for (let i = 29; i >= 0; i--) {
      const day = addDays(todayIST, -i);
      const key = dayKey(day);
      dailyBuckets.set(key, {
        key,
        label: fmt(day, { month: "short", day: "numeric" }),
        count: 0,
        uniqueUsers: 0,
        users: new Set(),
      });
    }

    // ---- Weekly series: last 12 Mon-Sun weeks ----
    const thisWeekStart = startOfWeek(todayIST);
    const weeklyBuckets = new Map<string, Bucket>();
    for (let i = 11; i >= 0; i--) {
      const start = addDays(thisWeekStart, -7 * i);
      const end = addDays(start, 6);
      weeklyBuckets.set(dayKey(start), {
        key: dayKey(start),
        label: `${fmt(start, { month: "short", day: "numeric" })} - ${fmt(end, {
          month: "short",
          day: "numeric",
        })}`,
        count: 0,
        uniqueUsers: 0,
        users: new Set(),
      });
    }

    // ---- Monthly series: last 12 calendar months ----
    const thisMonthStart = addMonths(todayIST, 0);
    const monthlyBuckets = new Map<string, Bucket>();
    for (let i = 11; i >= 0; i--) {
      const start = addMonths(thisMonthStart, -i);
      monthlyBuckets.set(monthKey(start), {
        key: monthKey(start),
        label: fmt(start, { month: "short", year: "numeric" }),
        count: 0,
        uniqueUsers: 0,
        users: new Set(),
      });
    }

    // ---- Hourly breakdown for today ----
    const hourlyToday = Array.from({ length: 24 }, (_, hour) => ({
      hour,
      label: `${((hour + 11) % 12) + 1}${hour < 12 ? "am" : "pm"}`,
      count: 0,
    }));

    // ---- Day-wise report: last 30 days, each with the reg numbers searched ----
    const dayReport = new Map<
      string,
      {
        date: string;
        label: string;
        weekday: string;
        count: number;
        uniqueUsers: number;
        users?: Set<string>;
        searches: Array<{
          id: string;
          reg_no: string;
          searched_name?: string;
          user_email: string;
          full_name?: string;
          created_at: string;
        }>;
      }
    >();
    for (let i = 0; i < 30; i++) {
      const day = addDays(todayIST, -i);
      const key = dayKey(day);
      dayReport.set(key, {
        date: key,
        label: fmt(day, { month: "short", day: "numeric", year: "numeric" }),
        weekday: fmt(day, { weekday: "long" }),
        count: 0,
        uniqueUsers: 0,
        users: new Set(),
        searches: [],
      });
    }

    for (const e of entries) {
      const day = dailyBuckets.get(e.dayKey);
      if (day) {
        day.count += 1;
        day.users!.add(e.user_email);
      }

      const week = weeklyBuckets.get(dayKey(startOfWeek(e.ist)));
      if (week) {
        week.count += 1;
        week.users!.add(e.user_email);
      }

      const month = monthlyBuckets.get(monthKey(e.ist));
      if (month) {
        month.count += 1;
        month.users!.add(e.user_email);
      }

      if (e.dayKey === dayKey(todayIST)) {
        hourlyToday[e.ist.getUTCHours()].count += 1;
      }

      const report = dayReport.get(e.dayKey);
      if (report) {
        report.count += 1;
        report.users!.add(e.user_email);
        report.searches.push({
          id: e.id,
          reg_no: e.searched_reg_no,
          searched_name: e.searched_name || undefined,
          user_email: e.user_email,
          full_name: nameOf(e.user_email),
          created_at: e.created_at,
        });
      }
    }

    const daily = finalizeBuckets([...dailyBuckets.values()]);
    const weekly = finalizeBuckets([...weeklyBuckets.values()]);
    const monthly = finalizeBuckets([...monthlyBuckets.values()]);

    const todayKey = dayKey(todayIST);
    const yesterdayKey = dayKey(addDays(todayIST, -1));

    const totals = {
      today: daily.find((d) => d.key === todayKey)?.count ?? 0,
      yesterday: daily.find((d) => d.key === yesterdayKey)?.count ?? 0,
      uniqueUsersToday: daily.find((d) => d.key === todayKey)?.uniqueUsers ?? 0,
      thisWeek: weekly[weekly.length - 1]?.count ?? 0,
      lastWeek: weekly[weekly.length - 2]?.count ?? 0,
      thisMonth: monthly[monthly.length - 1]?.count ?? 0,
      lastMonth: monthly[monthly.length - 2]?.count ?? 0,
      allTime: allTimeCount ?? rows.length,
    };

    const ranges = {
      day: summarise(entries, "Today", todayIST, addDays(todayIST, 1), nameOf),
      week: summarise(entries, "This week", thisWeekStart, addDays(thisWeekStart, 7), nameOf),
      month: summarise(entries, "This month", thisMonthStart, addMonths(thisMonthStart, 1), nameOf),
    };

    return NextResponse.json(
      {
        success: true,
        timezone: "Asia/Kolkata (UTC+5:30)",
        generatedAt: new Date().toISOString(),
        totals,
        series: { daily, weekly, monthly },
        hourlyToday,
        ranges,
        dayReport: [...dayReport.values()].map(({ users, ...rest }) => ({
          ...rest,
          uniqueUsers: users ? users.size : rest.uniqueUsers,
          searches: rest.searches.sort((a, b) => b.created_at.localeCompare(a.created_at)),
        })),
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("[Admin Search Analytics] Error:", error);
    return NextResponse.json(
      { error: "Internal server error", details: String(error) },
      { status: 500 }
    );
  }
}
