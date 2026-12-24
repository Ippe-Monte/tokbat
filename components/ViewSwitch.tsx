import { auth } from "@/auth";
import { getSql } from "@/lib/db";
import { readViewRole, SWITCHER_ROLES } from "@/lib/role";
import { setViewRole } from "@/app/actions";

const OPTIONS: Array<{ value: string; label: string }> = [
  { value: "off", label: "ปกติ" },
  { value: "manager", label: "ผู้จัดการ" },
  { value: "employee", label: "พนักงาน" },
];

// Owner and admin only: switch the screen to the manager or employee view to check it.
export default async function ViewSwitch() {
  const session = await auth();
  if (!session?.user?.id) return null;
  const row = (await getSql()`
    select role, company_id from app_users where id = ${session.user.id}`)[0];
  if (!row?.company_id || !SWITCHER_ROLES.includes(String(row.role))) return null;

  const preview = await readViewRole(String(row.role));
  return (
    <div className="sticky top-0 z-40 border-b border-[var(--line)] bg-[var(--card)] px-3 py-2">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="text-[var(--muted)]">
          {preview ? `กำลังดูในมุมมอง: ${OPTIONS.find((o) => o.value === preview)?.label}` : "ดูในมุมมอง"}
        </span>
        <div className="flex gap-1">
          {OPTIONS.map((o) => {
            const active = (preview ?? "off") === o.value;
            return (
              <form key={o.value} action={setViewRole}>
                <input type="hidden" name="view" value={o.value} />
                <button
                  type="submit"
                  className={`rounded-full px-3 py-1 ${active ? "bg-[var(--brand)] text-white" : "bg-[var(--gray-soft)] text-[var(--ink)]"}`}
                >
                  {o.label}
                </button>
              </form>
            );
          })}
        </div>
      </div>
    </div>
  );
}
