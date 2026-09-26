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
  // panel at all. The client-side check-access call remains as a second
  // layer, and every admin API independently re-verifies the role.
  const sessionCookie = await cookies().then((store) => store.get("gitamrepo_session"));
  const email = await getSessionEmail();

  if (!email) {
    redirect(sessionCookie ? "/?session=expired" : "/");
  }

  const role = await getUserRole(email);
  if (role !== "owner" && role !== "admin") {
    redirect("/");
  }

  return <AdminLayout>{children}</AdminLayout>;
}
