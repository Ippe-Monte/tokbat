import { Suspense } from "react";
import Link from "next/link";
import { getMe } from "@/lib/me";
import { shiftMonth, thMonth, todayBkk } from "@/lib/time";
import { loadMonth } from "@/lib/status";
import PageBar from "@/components/PageBar";
import MonthBody from "@/components/MonthBody";
import Icon from "@/components/Icon";

export default function MyHistoryPage(props: { searchParams: Promise<{ month?: string }> }) {
  return (
    <Suspense fallback={null}>
      <MyHistory searchParams={props.searchParams} />
    </Suspense>
  );
}

async function MyHistory({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const me = await getMe();
  const { month: monthParam } = await searchParams;
  const month = /^\d{4}-\d{2}$/.test(monthParam ?? "") ? (monthParam as string) : todayBkk().slice(0, 7);
  const data = await loadMonth(me.companyId, month);
  const emp = data.employees.find((e) => e.user_id === me.userId) ?? null;

  return (
    <>
      <PageBar title="ประวัติของฉัน" />
      <div className="flex flex-col gap-3 px-3.5 pt-2">
        <div className="card">
          <div className="navrow">
            <Link className="iconbtn" href={`/myhistory?month=${shiftMonth(month, -1)}`}><Icon name="back" size={18} /></Link>
            <b>{thMonth(month)}</b>
            <Link className="iconbtn" href={`/myhistory?month=${shiftMonth(month, 1)}`}><Icon name="right" size={18} /></Link>
          </div>
        </div>
        {emp ? <MonthBody data={data} emp={emp} /> : (
          <div className="card"><div className="empty">บัญชีนี้ยังไม่ได้เป็นพนักงานในระบบ</div></div>
        )}
      </div>
    </>
  );
}
