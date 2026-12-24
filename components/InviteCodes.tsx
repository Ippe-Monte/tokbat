import QRCode from "qrcode";
import { getSql } from "@/lib/db";
import { createInvite, revokeInvite } from "@/app/actions";

const ROLE_LABEL: Record<string, string> = {
  admin: "ผู้ดูแล",
  manager: "ผู้จัดการ",
  employee: "พนักงาน",
};

export default async function InviteCodes({
  companyId,
  role,
}: {
  companyId: string;
  role: string;
}) {
  const rows = await getSql()`
    select id, code, role, expires_at, revoked_at
    from invite_codes
    where company_id = ${companyId}
    order by created_at desc
    limit 30`;

  const now = Date.now();
  const roles = role === "owner" ? ["admin", "manager", "employee"] : ["manager", "employee"];

  type Item = { id: string; code: string; role: string; active: boolean; status: string; qr: string | null };
  const items: Item[] = await Promise.all(
    rows.map(async (row: Record<string, any>) => {
      const r = row as { id: string; code: string; role: string; expires_at: string | null; revoked_at: string | null };
      const expired = Boolean(r.expires_at) && new Date(r.expires_at as string).getTime() <= now;
      const active = !r.revoked_at && !expired;
      const status = r.revoked_at ? "ถูกยกเลิก" : expired ? "หมดอายุ" : "ใช้งานได้";
      const qr = active ? await QRCode.toDataURL(r.code, { width: 160, margin: 1 }) : null;
      return { id: String(r.id), code: r.code, role: r.role, active, status, qr };
    }),
  );

  return (
    <section className="flex flex-col gap-4 card p-4">
      <h2 className="font-semibold">รหัสเชิญ</h2>

      <form action={createInvite} className="flex flex-col gap-3">
        <select name="role" defaultValue="employee" className="rounded-xl border border-[var(--line)] px-4 py-3">
          {roles.map((r) => (
            <option key={r} value={r}>{ROLE_LABEL[r]}</option>
          ))}
        </select>
        <select name="days" defaultValue="0" className="rounded-xl border border-[var(--line)] px-4 py-3">
          <option value="0">ไม่หมดอายุ</option>
          <option value="7">หมดอายุใน 7 วัน</option>
          <option value="30">หมดอายุใน 30 วัน</option>
        </select>
        <button type="submit" className="rounded-xl bg-[var(--brand)] px-4 py-3 font-medium text-white">
          สร้างรหัสเชิญ
        </button>
      </form>

      {items.length === 0 && <p className="text-sm text-[var(--muted)]">ยังไม่มีรหัสเชิญ</p>}

      <ul className="flex flex-col gap-3">
        {items.map((it) => (
          <li key={it.id} className="flex flex-col gap-2 rounded-xl border border-[var(--line)] p-3">
            <div className="flex items-center justify-between">
              <span className="font-mono text-lg tracking-widest">{it.active ? it.code : "••••••••"}</span>
              <span className="text-xs text-[var(--muted)]">{ROLE_LABEL[it.role]} · {it.status}</span>
            </div>
            {it.qr && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={it.qr} alt={`QR รหัสเชิญ ${it.code}`} width={160} height={160} className="mx-auto" />
            )}
            {it.active && (
              <form action={revokeInvite}>
                <input type="hidden" name="id" value={String(it.id)} />
                <button type="submit" className="w-full rounded-xl border border-[var(--danger)] px-3 py-2 text-sm text-[var(--danger)]">
                  ยกเลิกรหัสนี้
                </button>
              </form>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
