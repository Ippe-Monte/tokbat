import { signIn } from "@/auth";

export default function LoginPage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col items-center justify-center gap-6 p-6">
      <h1 className="text-2xl font-semibold">ตอกบัตร (TokBat)</h1>
      <form
        action={async () => {
          "use server";
          await signIn("google", { redirectTo: "/" });
        }}
        className="w-full"
      >
        <button
          type="submit"
          className="w-full rounded-xl border-2 border-blue-500 px-4 py-3 font-medium text-blue-600"
        >
          เข้าสู่ระบบด้วย Google
        </button>
      </form>
    </main>
  );
}
