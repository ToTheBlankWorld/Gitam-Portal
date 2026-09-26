import { NextResponse } from "next/server";
import { getSessionEmail } from "@/lib/role-middleware";
import { getUserRole } from "@/lib/roles";

/**
 * Reports the signed-in user's role and owner access for the admin UI.
 * Identity comes from the session cookie - the request body is ignored, since
 * a client-chosen email must never decide authorization.
 */
export async function POST() {
  try {
    const email = await getSessionEmail();

    if (!email) {
      return NextResponse.json({ role: "user", hasAccess: false }, { status: 200 });
    }

    const userRole = await getUserRole(email);

    return NextResponse.json(
      {
        role: userRole,
        hasAccess: userRole === "owner",
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("[Admin Check-Access] Error:", error);
    return NextResponse.json(
      { role: "user", hasAccess: false },
      { status: 200 }
    );
  }
}
