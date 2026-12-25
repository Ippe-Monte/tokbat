import { getSql } from "@/lib/db";

export type ShiftRow = { id: string; name: string; start: string; end: string; grace: number };
export type ShiftCfg = {
  company: { start: string; end: string; grace: number };
  shifts: ShiftRow[];
  byId: Map<string, ShiftRow>;
};

export function addMinutes(hhmm: string, mins: number): string {
  const [h, m] = hhmm.split(":").map(Number);
  const t = Math.min(h * 60 + m + mins, 23 * 60 + 59);
  return `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
}

// A shift whose end is not after its start runs past midnight (e.g. 22:00-06:00).
export function isOvernight(start: string, end: string): boolean {
  return end <= start;
}

export async function loadShifts(companyId: string): Promise<ShiftCfg> {
  const sql = getSql();
  const [co, rows] = await Promise.all([
    sql`select to_char(work_start,'HH24:MI') as s, to_char(work_end,'HH24:MI') as e, late_grace_min as g
        from companies where id = ${companyId}`,
    sql`select id, name, to_char(start_time,'HH24:MI') as s, to_char(end_time,'HH24:MI') as e, grace_min as g
        from shifts where company_id = ${companyId} order by start_time, id`,
  ]);
  const c = (co[0] ?? {}) as Record<string, any>;
  const shifts = (rows as Record<string, any>[]).map((r) => ({
    id: String(r.id), name: String(r.name), start: String(r.s), end: String(r.e), grace: Number(r.g),
  }));
  return {
    company: { start: String(c.s ?? "08:00"), end: String(c.e ?? "17:00"), grace: Number(c.g ?? 10) },
    shifts,
    byId: new Map(shifts.map((s) => [s.id, s])),
  };
}

// An employee without a shift uses the company's working time.
export function effectiveShift(cfg: ShiftCfg, shiftId: string | null | undefined) {
  const s = shiftId ? cfg.byId.get(String(shiftId)) : undefined;
  return s
    ? { name: s.name, start: s.start, end: s.end, grace: s.grace, own: true }
    : { name: "ตามบริษัท", start: cfg.company.start, end: cfg.company.end, grace: cfg.company.grace, own: false };
}

export function lateAfterFor(cfg: ShiftCfg, shiftId: string | null | undefined): string {
  const e = effectiveShift(cfg, shiftId);
  return addMinutes(e.start, e.grace);
}
