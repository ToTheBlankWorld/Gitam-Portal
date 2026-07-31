import { redirect } from "next/navigation";

// Timetable is disabled: GITAM exposes no working public timetable endpoint since
// the batch edge function was retired. Course Structure replaces it in the nav.
export default function TimetablePage() {
  redirect("/dashboard/courses");
}
