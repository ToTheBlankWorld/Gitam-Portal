import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { DashboardLayout } from "@/components/dashboard/layout";


export default async function DashboardRootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Check authentication
  const cookieStore = await cookies();
  const session = cookieStore.get("chitti_session");
  const userId = cookieStore.get("chitti_user");

  if (!session || !userId) {
    redirect("/");
  }

  return <DashboardLayout userId={userId.value}>{children}</DashboardLayout>;
}
