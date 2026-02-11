import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { isServerEnabled } from "@/lib/server-status";

/**
 * Hook to check if server is enabled and redirect to maintenance page if not
 * Only checks for non-admin users
 */
export function useServerStatus() {
  const router = useRouter();

  useEffect(() => {
    const checkServer = async () => {
      const userRole = localStorage.getItem("userRole");
      
      // Only check for non-admin users
      if (userRole !== "admin" && userRole !== "owner") {
        const enabled = await isServerEnabled();
        if (!enabled) {
          router.push("/server-off");
        }
      }
    };

    // Check on mount
    checkServer();

    // Check every 10 seconds
    const interval = setInterval(checkServer, 10000);

    return () => clearInterval(interval);
  }, [router]);
}
