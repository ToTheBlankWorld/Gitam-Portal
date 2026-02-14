"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { AdvancedAuthLoader } from "@/components/effects/advanced-auth-loader";

function QRCallbackContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const step = searchParams.get("step");

  useEffect(() => {
    // If not success step, redirect home
    if (step !== "success") {
      router.push("/");
    }
  }, [step, router]);

  return (
    <div className="min-h-screen bg-[#0d0d0d] flex flex-col items-center justify-center gap-4">
      <AdvancedAuthLoader />
      <p className="text-gray-400 text-sm">Processing...</p>
    </div>
  );
}

/**
 * QR Callback Page
 * This page is used when manually visiting /auth/qr-callback
 * Normally the API route /api/auth/qr-callback handles the OAuth exchange
 * This is just a fallback for the success page redirect
 */
export default function QRCallbackPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#0d0d0d] flex items-center justify-center">
          <p className="text-white">Loading...</p>
        </div>
      }
    >
      <QRCallbackContent />
    </Suspense>
  );
}
