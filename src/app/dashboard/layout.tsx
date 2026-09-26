import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { DashboardLayout } from "@/components/dashboard/layout";
import { getSession } from "@/lib/session";


export default async function DashboardRootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get("gitamrepo_session");

  // Server-side validation: decrypts the session and rejects it once its
  // absolute 24-hour lifetime has passed - even when the browser still holds
  // the cookie. This is the authoritative expiry check; JavaScript is not
  // involved.
  const session = await getSession();

  if (!session) {
    // No cookie at all -> plain sign-in. A cookie that fails validation means
    // the session aged out (or was corrupted) -> tell the user why.
    redirect(sessionCookie ? "/?session=expired" : "/");
  }

  const userId = cookieStore.get("gitamrepo_user");

  return <DashboardLayout userId={userId?.value ?? session.userId}>{children}</DashboardLayout>;
}
