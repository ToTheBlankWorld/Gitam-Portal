"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import { LogOut, Home, Shield } from "lucide-react";
import { Button } from "@/components/ui/button";

function ProtectedRegistrationContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [mounted, setMounted] = useState(false);
  const [protectionMessage, setProtectionMessage] = useState("");

  useEffect(() => {
    setMounted(true);
    const message = searchParams.get("message");
    if (message) {
      setProtectionMessage(decodeURIComponent(message));
    }
  }, [searchParams]);

  const handleLogout = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/");
    } catch (err) {
      console.error("Logout error:", err);
      router.push("/");
    }
  };

  if (!mounted) return null;

  return (
    <div className="min-h-screen bg-gradient-to-br from-gitamrepo-dark via-gitamrepo-dark-light to-gitamrepo-dark flex items-center justify-center p-4">
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-20 right-20 w-72 h-72 bg-red-500/10 rounded-full blur-3xl" />
        <div className="absolute bottom-20 left-20 w-96 h-96 bg-orange-500/10 rounded-full blur-3xl" />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
        className="relative max-w-2xl"
      >
        <div className="bg-gitamrepo-dark-light border border-red-500/30 rounded-2xl p-8 md:p-12 shadow-2xl">
          {/* Icon */}
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ delay: 0.2, duration: 0.4 }}
            className="w-20 h-20 bg-red-600/20 rounded-xl flex items-center justify-center mx-auto mb-6 border border-red-500/50"
          >
            <Shield className="w-10 h-10 text-red-400" />
          </motion.div>

          {/* Content */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.3 }}
            className="text-center space-y-4 mb-8"
          >
            <h1 className="text-3xl md:text-4xl font-bold text-white">
              Access Restricted
            </h1>
            <p className="text-gray-300 text-lg">
              This registration has been protected.
            </p>
            
            {/* Custom Protection Message */}
            {protectionMessage && (
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.4 }}
                className="bg-red-600/20 border border-red-500/40 rounded-lg p-5 mt-6"
              >
                <p className="text-white font-semibold text-base break-words">
                  "{protectionMessage}"
                </p>
              </motion.div>
            )}
          </motion.div>

          {/* Actions */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.5 }}
            className="flex flex-col gap-3 sm:flex-row sm:justify-center"
          >
            <Button
              onClick={handleLogout}
              className="bg-red-600 hover:bg-red-700 text-white flex items-center justify-center gap-2"
            >
              <LogOut className="w-4 h-4" />
              Sign Out
            </Button>
            <Button
              onClick={() => router.push("/")}
              variant="outline"
              className="text-white border-white/20 hover:bg-white/10 flex items-center justify-center gap-2"
            >
              <Home className="w-4 h-4" />
              Home
            </Button>
          </motion.div>

          {/* Footer Message */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.6 }}
            className="mt-8 pt-6 border-t border-white/10 text-center"
          >
            <p className="text-xs text-gray-500">
              gitam-repo © 2026 | Educational Portal
            </p>
          </motion.div>
        </div>
      </motion.div>
    </div>
  );
}

import { Suspense } from "react";

export default function ProtectedRegistrationPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-gradient-to-br from-gitamrepo-dark via-gitamrepo-dark-light to-gitamrepo-dark flex items-center justify-center"><div className="text-gray-300">Loading...</div></div>}>
      <ProtectedRegistrationContent />
    </Suspense>
  );
}
