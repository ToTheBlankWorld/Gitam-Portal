/**
 * Dashboard SGPA fallback tests — exercises pickLatestSgpa() from the glearn
 * normalization layer with fabricated semester data (no network).
 *
 * Usage: npx tsx scripts/sgpa-fallback-test.ts
 */
import { pickLatestSgpa } from "../src/lib/gitam/glearn";

type Sem = { semester: number; sgpa: string };

let failures = 0;
function check(name: string, actual: unknown, expected: unknown) {
  const pass = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${pass ? "PASS" : "FAIL"}  ${name}${pass ? "" : ` — got ${JSON.stringify(actual)}, expected ${JSON.stringify(expected)}`}`);
  if (!pass) failures++;
}

// A. Current (latest) semester has an SGPA -> it is used.
const A: Sem[] = [
  { semester: 5, sgpa: "8.10" },
  { semester: 6, sgpa: "8.39" },
  { semester: 7, sgpa: "8.75" },
];
check("A: current semester has SGPA -> current used", pickLatestSgpa(A), { sgpa: "8.75", semester: 7 });

// B. Current semester is running (no SGPA yet) -> previous semester used.
const B: Sem[] = [
  { semester: 5, sgpa: "8.10" },
  { semester: 6, sgpa: "8.39" },
  { semester: 7, sgpa: "" }, // in progress, glearn sends ""
];
check("B: current empty -> previous used", pickLatestSgpa(B), { sgpa: "8.39", semester: 6 });

// C. Multiple previous semesters -> most recent WITH a valid SGPA wins.
const C: Sem[] = [
  { semester: 4, sgpa: "7.90" },
  { semester: 5, sgpa: "" },
  { semester: 6, sgpa: "8.39" },
  { semester: 7, sgpa: "" },
  { semester: 8, sgpa: "" },
];
check("C: most recent valid picked", pickLatestSgpa(C), { sgpa: "8.39", semester: 6 });

// D. No semester has an SGPA -> null (dashboard keeps its "--" empty state).
const D: Sem[] = [
  { semester: 1, sgpa: "" },
  { semester: 2, sgpa: "" },
];
check("D: nothing graded -> null", pickLatestSgpa(D), null);
check("D2: no semesters at all -> null", pickLatestSgpa([]), null);

// E. Invalid values are ignored exactly like the spec's list.
const E: Sem[] = [
  { semester: 4, sgpa: "7.90" },
  { semester: 5, sgpa: "--" },   // placeholder dash
  { semester: 6, sgpa: "null" }, // literal junk
  { semester: 7, sgpa: "  " },   // whitespace/empty
];
check("E: -- / junk / blank ignored", pickLatestSgpa(E), { sgpa: "7.90", semester: 4 });

// Out-of-order input (glearn rows are sorted before this runs, but be safe).
const F: Sem[] = [
  { semester: 7, sgpa: "" },
  { semester: 5, sgpa: "8.10" },
  { semester: 6, sgpa: "8.39" },
];
check("F: unordered input still picks highest semester with SGPA", pickLatestSgpa(F), { sgpa: "8.39", semester: 6 });

console.log(failures === 0 ? "\nAll SGPA fallback tests passed." : `\n${failures} test(s) FAILED.`);
process.exit(failures === 0 ? 0 : 1);
