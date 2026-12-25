import { loadShifts, isOvernight, addMinutes } from "@/lib/shifts";
import { getSql } from "@/lib/db";
import { updateWorkTime, saveShift, deleteShift } from "@/app/actions";

function TimeFields({ start, end, grace }: { start: string; end: string; grace: number }) {
  return (
    <>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
        <div><label className="lbl2">เวลาเข้างาน</label><input type="time" name="start" defaultValue={start} required className="inp" /></div>
        <div><label className="lbl2">เวลาออกงาน</label><input type="time" name="end" defaultValue={end} required className="inp" /></div>
      </div>
      <label className="lbl2">ผ่อนผันสาย (นาที)</label>
      <input type="number" name="grace" min={0} max={120} defaultValue={grace} required className="inp" />
    </>
  );
}

export default async function ShiftSettings({ companyId }: { companyId: string }) {
  const cfg = await loadShifts(companyId);
  const counts = await getSql()`
    select shift_id::text as id, count(*)::int as n from employees
    where company_id = ${companyId} and status = 'active' and shift_id is not null group by shift_id`;
  const n = new Map((counts as Record<string, any>[]).map((r) => [String(r.id), Number(r.n)]));
  const c = cfg.company;
  const key = (...p: unknown[]) => p.join("|");
  return (
    <section className="card">
      <h3>เวลาทำงานและกะ</h3>
      <div className="muted" style={{ marginBottom: 8 }}>
        พนักงานที่ไม่ได้กำหนดกะ จะใช้เวลาของบริษัท · มาสายเมื่อสแกนเข้าหลังเวลาเข้างาน + เวลาผ่อนผัน
      </div>

      <details key={key("co", c.start, c.end, c.grace)}>
        <summary style={{ cursor: "pointer", fontWeight: 700 }}>
          เวลาของบริษัท: {c.start}–{c.end} · สายหลัง {addMinutes(c.start, c.grace)} · แก้ไข
        </summary>
        <form action={updateWorkTime} style={{ marginTop: 10 }}>
          <TimeFields start={c.start} end={c.end} grace={c.grace} />
          <button type="submit" className="btn" style={{ marginTop: 8 }}>บันทึกเวลาบริษัท</button>
        </form>
      </details>

      <div style={{ marginTop: 14, fontWeight: 700 }}>กะทำงาน</div>
      {cfg.shifts.length === 0 && <div className="muted" style={{ margin: "6px 0" }}>ยังไม่มีกะ — ทุกคนใช้เวลาของบริษัท</div>}
      {cfg.shifts.map((s) => (
        <details key={key(s.id, s.name, s.start, s.end, s.grace)} style={{ marginTop: 8 }}>
          <summary style={{ cursor: "pointer" }}>
            <b>{s.name}</b> · {s.start}–{s.end}{isOvernight(s.start, s.end) ? " (ข้ามคืน)" : ""} · {n.get(s.id) ?? 0} คน · แก้ไข
          </summary>
          <form action={saveShift} style={{ marginTop: 8 }}>
            <input type="hidden" name="id" value={s.id} />
            <label className="lbl2">ชื่อกะ</label>
            <input name="name" defaultValue={s.name} required maxLength={40} className="inp" />
            <TimeFields start={s.start} end={s.end} grace={s.grace} />
            <button type="submit" className="btn" style={{ marginTop: 8 }}>บันทึกกะ</button>
          </form>
          <form action={deleteShift} style={{ marginTop: 6 }}>
            <input type="hidden" name="id" value={s.id} />
            <button type="submit" className="btn danger">ลบกะนี้</button>
            <div className="muted" style={{ marginTop: 4 }}>คนที่อยู่กะนี้จะกลับไปใช้เวลาของบริษัท</div>
          </form>
        </details>
      ))}

      <details key={key("new", cfg.shifts.length)} style={{ marginTop: 12 }}>
        <summary style={{ cursor: "pointer", fontWeight: 700 }}>+ เพิ่มกะ</summary>
        <form action={saveShift} style={{ marginTop: 8 }}>
          <label className="lbl2">ชื่อกะ</label>
          <input name="name" required maxLength={40} placeholder="เช่น กะเช้า" className="inp" />
          <TimeFields start="08:00" end="17:00" grace={10} />
          <div className="muted" style={{ marginTop: 4 }}>กะข้ามคืน เช่น 22:00–06:00 ใส่เวลาออกน้อยกว่าเวลาเข้าได้เลย</div>
          <button type="submit" className="btn" style={{ marginTop: 8 }}>เพิ่มกะ</button>
        </form>
      </details>
    </section>
  );
}
