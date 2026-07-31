"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Users,
  Search,
  Loader2,
  BadgeCheck,
  UserX,
  Download,
  History,
  Info,
  AlertTriangle,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";

const RECENT_KEY = "faculty_recent_ids";
const RECENT_LIMIT = 8;

type LookupState =
  | { status: "idle" }
  | { status: "loading"; employeeId: string }
  | { status: "found"; employeeId: string; photo: string }
  | { status: "missing"; employeeId: string }
  | { status: "error"; employeeId: string; message: string };

interface LookupResponse {
  success: boolean;
  employeeId?: string;
  found?: boolean;
  photo?: string | null;
  error?: string;
}

export default function FacultyPage() {
  const [empId, setEmpId] = useState("");
  const [result, setResult] = useState<LookupState>({ status: "idle" });
  const [recent, setRecent] = useState<string[]>([]);

  useEffect(() => {
    try {
      const stored = localStorage.getItem(RECENT_KEY);
      if (stored) setRecent(JSON.parse(stored));
    } catch {
      // A malformed entry just means there is no history to show.
    }
  }, []);

  const rememberId = useCallback((id: string) => {
    setRecent((prev) => {
      const next = [id, ...prev.filter((r) => r !== id)].slice(0, RECENT_LIMIT);
      try {
        localStorage.setItem(RECENT_KEY, JSON.stringify(next));
      } catch {
        // Private-mode storage failure is not worth interrupting the lookup.
      }
      return next;
    });
  }, []);

  const lookup = useCallback(
    async (rawId: string) => {
      const id = rawId.trim();
      if (!id) return;

      if (!/^\d{1,10}$/.test(id)) {
        setResult({ status: "error", employeeId: id, message: "Employee ID must be numbers only." });
        return;
      }

      setEmpId(id);
      setResult({ status: "loading", employeeId: id });

      try {
        const response = await fetch(`/api/faculty/lookup?empid=${id}`);
        const data: LookupResponse = await response.json();

        if (!data.success) {
          setResult({
            status: "error",
            employeeId: id,
            message: data.error || "Lookup failed. Try again.",
          });
          return;
        }

        if (data.found && data.photo) {
          setResult({ status: "found", employeeId: id, photo: data.photo });
          rememberId(id);
        } else {
          setResult({ status: "missing", employeeId: id });
        }
      } catch {
        setResult({
          status: "error",
          employeeId: id,
          message: "Network error. Check your connection and try again.",
        });
      }
    },
    [rememberId]
  );

  const clearRecent = () => {
    setRecent([]);
    try {
      localStorage.removeItem(RECENT_KEY);
    } catch {
      // Nothing to do - the in-memory list is already cleared.
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="p-2.5 rounded-xl bg-blue-500/10">
          <Users className="h-6 w-6 text-blue-500" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-white dark:text-white light:text-gray-900">
            Faculty Lookup
          </h1>
          <p className="text-sm text-gray-400 dark:text-gray-400 light:text-gray-600">
            Search the GITAM staff directory by employee ID
          </p>
        </div>
      </div>

      {/* Search */}
      <div className="glass rounded-xl p-6">
        <div className="flex items-center gap-2 mb-4">
          <Search className="h-4 w-4 text-gray-400" />
          <h2 className="text-sm font-semibold text-white dark:text-white light:text-gray-900">
            Employee ID
          </h2>
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <Input
            inputMode="numeric"
            placeholder="e.g. 2001"
            value={empId}
            onChange={(e) => setEmpId(e.target.value.replace(/[^\d]/g, ""))}
            onKeyDown={(e) => e.key === "Enter" && lookup(empId)}
            className="bg-white/5 border-white/10 flex-1 h-11 text-base"
          />
          <Button
            onClick={() => lookup(empId)}
            disabled={!empId.trim() || result.status === "loading"}
            className="h-11 px-6 bg-blue-600 text-white hover:bg-blue-500 disabled:opacity-40"
          >
            {result.status === "loading" ? (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <Search className="h-4 w-4 mr-2" />
            )}
            Look up
          </Button>
        </div>

        {/* Recent lookups */}
        {recent.length > 0 && (
          <div className="mt-5 pt-4 border-t border-white/10">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-1.5 text-xs text-gray-500">
                <History className="h-3.5 w-3.5" />
                Recent
              </div>
              <button
                onClick={clearRecent}
                className="text-xs text-gray-500 hover:text-gray-300 transition-colors flex items-center gap-1"
              >
                <X className="h-3 w-3" />
                Clear
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {recent.map((id) => (
                <button
                  key={id}
                  onClick={() => lookup(id)}
                  className={cn(
                    "px-3 py-1.5 rounded-lg text-xs font-medium transition-colors",
                    "bg-white/5 text-gray-300 hover:bg-white/10 hover:text-white",
                    result.status !== "idle" &&
                      result.employeeId === id &&
                      "bg-blue-600/20 text-blue-300"
                  )}
                >
                  {id}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Result */}
      {result.status === "loading" && <ResultSkeleton employeeId={result.employeeId} />}

      {result.status === "found" && (
        <FacultyCard employeeId={result.employeeId} photo={result.photo} />
      )}

      {result.status === "missing" && (
        <StatusPanel
          tone="warning"
          icon={UserX}
          title={`No record for ${result.employeeId}`}
          body="The staff directory has no photo filed against this employee ID. Either the ID does not exist or the record carries no photo."
        />
      )}

      {result.status === "error" && (
        <StatusPanel
          tone="critical"
          icon={AlertTriangle}
          title="Lookup failed"
          body={result.message}
        />
      )}

      {result.status === "idle" && (
        <div className="glass rounded-xl p-10 text-center">
          <div className="inline-flex p-3 rounded-full bg-white/5 mb-4">
            <Search className="h-6 w-6 text-gray-500" />
          </div>
          <p className="text-white dark:text-white light:text-gray-900 font-medium">
            Enter an employee ID to begin
          </p>
          <p className="text-sm text-gray-400 mt-1 max-w-md mx-auto">
            IDs are numeric and appear on staff profiles and course allocations.
          </p>
        </div>
      )}

      {/* What this page can and cannot show */}
      <div className="glass rounded-xl p-4 flex gap-3">
        <Info className="h-4 w-4 text-gray-400 flex-shrink-0 mt-0.5" />
        <p className="text-xs text-gray-400 dark:text-gray-400 light:text-gray-600 leading-relaxed">
          GITAM publishes no open faculty-details API - every name, department and email
          endpoint sits behind the staff login. The official portrait is the only record
          reachable without credentials, so that is what this lookup returns.
        </p>
      </div>
    </div>
  );
}

function FacultyCard({ employeeId, photo }: { employeeId: string; photo: string }) {
  return (
    <div className="glass rounded-xl p-6 flex flex-col sm:flex-row gap-6">
      {/* Portrait */}
      <div className="w-40 h-40 mx-auto sm:mx-0 flex-shrink-0 rounded-xl overflow-hidden bg-white/5 ring-1 ring-white/10">
        {/* Data URI from our own API - next/image optimisation adds nothing here. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={photo} alt={`Faculty ${employeeId}`} className="w-full h-full object-cover" />
      </div>

      {/* Details */}
      <div className="flex-1 min-w-0 flex flex-col justify-center text-center sm:text-left">
        <div className="inline-flex items-center gap-1.5 self-center sm:self-start px-2.5 py-1 rounded-full bg-emerald-500/10 mb-3">
          <BadgeCheck className="h-3.5 w-3.5 text-emerald-400" />
          <span className="text-xs font-medium text-emerald-400">Record found</span>
        </div>

        <p className="text-xs uppercase tracking-wider text-gray-500">Employee ID</p>
        <p className="text-3xl font-bold text-white dark:text-white light:text-gray-900 tabular-nums">
          {employeeId}
        </p>

        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-left">
          <Field label="Source" value="GITAM staff directory" />
          <Field label="Portrait" value="On record" />
        </div>

        <div className="mt-5 flex flex-wrap gap-2 justify-center sm:justify-start">
          <a href={photo} download={`faculty-${employeeId}.jpg`}>
            <Button
              variant="ghost"
              size="sm"
              className="text-gray-300 hover:text-white bg-white/5 hover:bg-white/10"
            >
              <Download className="h-4 w-4 mr-2" />
              Download photo
            </Button>
          </a>
        </div>
      </div>
    </div>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-white/5 px-3 py-2">
      <p className="text-[11px] uppercase tracking-wider text-gray-500">{label}</p>
      <p className="text-sm text-white dark:text-white light:text-gray-900 mt-0.5">{value}</p>
    </div>
  );
}

function StatusPanel({
  tone,
  icon: Icon,
  title,
  body,
}: {
  tone: "warning" | "critical";
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  body: string;
}) {
  // Status colour always ships with an icon and a label, never colour alone.
  const styles =
    tone === "critical"
      ? { ring: "ring-red-500/20", bg: "bg-red-500/10", fg: "text-red-400" }
      : { ring: "ring-amber-500/20", bg: "bg-amber-500/10", fg: "text-amber-400" };

  return (
    <div className={cn("glass rounded-xl p-6 ring-1 flex gap-4", styles.ring)}>
      <div className={cn("p-2 rounded-lg h-fit", styles.bg)}>
        <Icon className={cn("h-5 w-5", styles.fg)} />
      </div>
      <div>
        <p className={cn("font-semibold", styles.fg)}>{title}</p>
        <p className="text-sm text-gray-400 dark:text-gray-400 light:text-gray-600 mt-1 max-w-xl">
          {body}
        </p>
      </div>
    </div>
  );
}

function ResultSkeleton({ employeeId }: { employeeId: string }) {
  return (
    <div className="glass rounded-xl p-6 flex flex-col sm:flex-row gap-6">
      <div className="w-40 h-40 mx-auto sm:mx-0 rounded-xl bg-white/5 animate-pulse flex items-center justify-center">
        <Loader2 className="h-6 w-6 text-gray-600 animate-spin" />
      </div>
      <div className="flex-1 flex flex-col justify-center gap-3">
        <div className="h-3 w-24 rounded bg-white/5 animate-pulse" />
        <div className="h-8 w-40 rounded bg-white/5 animate-pulse" />
        <p className="text-sm text-gray-500">Checking the staff directory for {employeeId}...</p>
      </div>
    </div>
  );
}
