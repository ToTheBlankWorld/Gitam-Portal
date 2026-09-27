import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { AdminLayout } from "@/components/admin/layout";
import { getSessionEmail } from "@/lib/role-middleware";
import { getUserRole } from "@/lib/roles";

export default async function AdminRoot({
  children,
}: {
  children: React.ReactNode;
}) {
  // Server-side gate: only verified owner/admin sessions render the admin
  // panel at all. Identity comes from the dashboard session or the OTP
  // identity cookie (owners arrive here straight from the choice page, before
  // any registration-number step). The client-side check-access call remains
  // as a second layer, and every admin API independently re-verifies the role.
  const cookieStore = await cookies();
  const hadAuthCookie = Boolean(
    cookieStore.get("gitamrepo_session") || cookieStore.get("gitamrepo_auth")
  );
  const email = await getSessionEmail();

  if (!email) {
    redirect(hadAuthCookie ? "/?session=expired" : "/");
  }

  const role = await getUserRole(email);
  if (role !== "owner" && role !== "admin") {
    redirect("/");
  }

  return <AdminLayout>{children}</AdminLayout>;
}
