import "server-only";

import { io } from "next/cache";
import { cookies } from "next/headers";

import { type IsoDate, isValidTimeZone, todayIn } from "@/lib/planner/dates";

/** Most students are in India; the browser reports the real zone (tz cookie). */
export const DEFAULT_TIME_ZONE = "Asia/Kolkata";
export const TIME_ZONE_COOKIE = "tz";

export async function getTimeZone(): Promise<string> {
  const zone = (await cookies()).get(TIME_ZONE_COOKIE)?.value;
  return zone && zone.length <= 64 && isValidTimeZone(zone)
    ? zone
    : DEFAULT_TIME_ZONE;
}

/** The student's calendar date, read at request time. */
export async function getToday(): Promise<IsoDate> {
  const zone = await getTimeZone();
  await io();
  return todayIn(zone);
}
