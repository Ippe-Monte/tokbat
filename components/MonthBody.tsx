import { ST, type MonthData, type Emp } from "@/lib/status";
import { fmtHours, thDate } from "@/lib/time";
import Icon from "@/components/Icon";

// Mockup "monthBody": totals row + per-day table for one employee and month.
export default function MonthBody({ data, emp }: { data: MonthData; emp: Emp }) {
  const m = data.monthSummary(emp);
  const rows = m.rows.slice().reverse();
  return (
    <>
      <div className="card">
        <div className="stat">
          <div><span className="muted">มา</span><div className="sumbig">{m.present + m.late} วัน</div></div>
          <div><span className="muted">สาย</span><div className="sumbig">{m.late} วัน</div></div>
          <div><span className="muted">ขาด</span><div className="sumbig">{m.absent} วัน</div></div>
          <div style={{ textAlign: "right" }}><span className="muted">ชม.รวม</span><div className="sumbig">{fmtHours(m.hours)}</div></div>
        </div>
      </div>
      <div className="tbl-wrap">
        <table>
          <thead><tr><th>วันที่</th><th>เข้า</th><th>ออก</th><th className="num">ชม.</th><th>สถานะ</th></tr></thead>
          <tbody>
            {rows.length ? rows.map((r) => (
              <tr key={r.ymd}>
                <td>{thDate(r.ymd)}</td><td>{r.inT}</td><td>{r.outT}</td>
                <td className="num">{r.hours ? fmtHours(r.hours) : "—"}</td>
                <td><span className={`chip ${ST[r.st].cls}`}>{ST[r.st].label}</span></td>
              </tr>
            )) : (
              <tr><td colSpan={5}><div className="empty"><div className="ei"><Icon name="list" size={24} /></div>ไม่มีข้อมูลในเดือนนี้</div></td></tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}
