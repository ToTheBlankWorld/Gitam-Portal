"use client";

import { useState, useEffect } from "react";
import { Loader2, Copy, CheckCircle2, AlertCircle } from "lucide-react";
import QRCode from "qrcode.react";
import { Button } from "@/components/ui/button";

interface QRSignInProps {
  onAuthSuccess: (email: string, session: any) => void;
  onError: (error: string) => void;
}

export function QRSignIn({ onAuthSuccess, onError }: QRSignInProps) {
  const [token, setToken] = useState<string>("");
  const [qrPayload, setQrPayload] = useState<string>("");
  const [isLoading, setIsLoading] = useState(true);
  const [isPolling, setIsPolling] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string>("");

  // Generate QR token on mount
  useEffect(() => {
    const generateToken = async () => {
      try {
        const response = await fetch("/api/auth/qr/generate", {
          method: "POST",
        });

        if (!response.ok) throw new Error("Failed to generate QR token");

        const data = await response.json();
        setToken(data.token);
        setQrPayload(data.qrPayload);
        setIsLoading(false);
        setIsPolling(true);

        console.log("[QRSignIn] Token generated, starting polling");
        pollForCompletion(data.token);
      } catch (err) {
        console.error("[QRSignIn] Generate error:", err);
        setError("Failed to generate QR code");
        setIsLoading(false);
        onError("Failed to generate QR code");
      }
    };

    generateToken();
  }, [onError]);

  const pollForCompletion = async (tkn: string) => {
    const maxAttempts = 600; // 10 minutes with 1-second intervals
    let attempts = 0;

    const interval = setInterval(async () => {
      attempts++;

      if (attempts > maxAttempts) {
        clearInterval(interval);
        setIsPolling(false);
        setError("QR code expired. Please try again.");
        onError("QR code expired");
        return;
      }

      try {
        const response = await fetch(`/api/auth/qr/token/${tkn}`);
        const data = await response.json();

        console.log("[QRSignIn] Poll check:", data.status);

        if (data.status === "completed") {
          console.log("[QRSignIn] Token completed!");
          clearInterval(interval);
          setIsPolling(false);

          // Session is available now
          if (data.session) {
            onAuthSuccess(data.userEmail, data.session);
          }
        } else if (data.status === "expired") {
          clearInterval(interval);
          setIsPolling(false);
          setError("QR code expired. Please try again.");
          onError("QR code expired");
        }
      } catch (err) {
        console.error("[QRSignIn] Poll error:", err);
      }
    }, 1000); // Poll every 1 second
  };

  const copyToClipboard = () => {
    navigator.clipboard.writeText(qrPayload);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center space-y-4 py-8">
        <Loader2 className="w-8 h-8 animate-spin text-blue-500" />
        <p className="text-gray-400 text-sm">Generating QR code...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-4">
        <div className="flex items-center gap-2 text-red-500">
          <AlertCircle className="w-5 h-5" />
          <p className="text-sm">{error}</p>
        </div>
        <Button
          onClick={() => window.location.reload()}
          className="w-full bg-blue-600 hover:bg-blue-700 text-white"
        >
          Try Again
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* QR Code Display */}
      <div className="flex justify-center">
        <div className="bg-white p-4 rounded-lg shadow-lg">
          <QRCode value={qrPayload} size={256} level="M" includeMargin={true} />
        </div>
      </div>

      {/* Instructions */}
      <div className="text-center space-y-2">
        <h3 className="text-lg font-semibold text-white">Scan with your phone</h3>
        <p className="text-gray-400 text-sm">
          Open camera or QR scanner on your phone and scan this code
        </p>
      </div>

      {/* Copy URL Button (fallback) */}
      <Button
        variant="outline"
        onClick={copyToClipboard}
        className="w-full flex items-center justify-center gap-2 border-gray-600 text-gray-300 hover:bg-gray-900"
      >
        {copied ? (
          <>
            <CheckCircle2 className="w-4 h-4" />
            Copied!
          </>
        ) : (
          <>
            <Copy className="w-4 h-4" />
            Copy Link
          </>
        )}
      </Button>

      {/* Polling Status */}
      {isPolling && (
        <div className="flex items-center justify-center gap-2 text-gray-400 text-sm">
          <Loader2 className="w-4 h-4 animate-spin" />
          Waiting for confirmation...
        </div>
      )}
    </div>
  );
}
