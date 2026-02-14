"use client";

import { useState, useEffect } from "react";
import { Loader2, Copy, CheckCircle2 } from "lucide-react";
import QRCode from "qrcode.react";
import { useToast } from "@/hooks/use-toast";

interface QRDisplayProps {
  onAuthSuccess: (session: any, email: string) => void;
  onError: (error: string) => void;
}

export function QRDisplay({ onAuthSuccess, onError }: QRDisplayProps) {
  const [token, setToken] = useState<string>("");
  const [qrPayload, setQrPayload] = useState<string>("");
  const [isLoading, setIsLoading] = useState(true);
  const [isPolling, setIsPolling] = useState(false);
  const [copied, setCopied] = useState(false);
  const { toast } = useToast();

  // Generate QR token on mount
  useEffect(() => {
    const generateQRToken = async () => {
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

        // Start polling for mobile completion
        pollForCompletion(data.token);
      } catch (error) {
        console.error("[QRDisplay] Generation error:", error);
        onError("Failed to generate QR code");
        setIsLoading(false);
      }
    };

    generateQRToken();
  }, [onError]);

  const pollForCompletion = async (qrToken: string) => {
    const pollInterval = setInterval(async () => {
      try {
        const response = await fetch(`/api/auth/qr/token/${qrToken}`);
        const data = await response.json();

        console.log("[QRDisplay] Poll response:", data);

        if (data.isCompleted === true && data.session) {
          clearInterval(pollInterval);
          setIsPolling(false);

          console.log("[QRDisplay] Authentication completed!");
          onAuthSuccess(data.session, data.userEmail);
        }
      } catch (error) {
        console.error("[QRDisplay] Poll error:", error);
      }
    }, 1000); // Poll every second

    // Stop polling after 10 minutes
    setTimeout(() => {
      clearInterval(pollInterval);
      setIsPolling(false);
      if (isPolling) {
        onError("QR code expired");
      }
    }, 10 * 60 * 1000);
  };

  const copyToken = async () => {
    try {
      await navigator.clipboard.writeText(token);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      toast({
        title: "Copied!",
        description: "Token copied to clipboard",
      });
    } catch (error) {
      console.error("Copy error:", error);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-8">
        <Loader2 className="w-8 h-8 animate-spin text-blue-500" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* QR Code Display */}
      <div className="flex justify-center">
        <div className="bg-white p-4 rounded-lg">
          {qrPayload && (
            <QRCode
              value={qrPayload}
              size={256}
              level="H"
              includeMargin={true}
            />
          )}
        </div>
      </div>

      {/* Token Display */}
      <div className="flex items-center justify-between bg-white/5 p-3 rounded-lg">
        <code className="text-sm font-mono text-gray-300">{token}</code>
        <button
          onClick={copyToken}
          className="ml-2 p-2 hover:bg-white/10 rounded transition-colors"
          title="Copy token"
        >
          {copied ? (
            <CheckCircle2 className="w-4 h-4 text-green-400" />
          ) : (
            <Copy className="w-4 h-4 text-gray-400" />
          )}
        </button>
      </div>

      {/* Instructions */}
      <div className="text-center space-y-2">
        <p className="text-sm text-gray-300">
          Scan this QR code with your phone or visit:
        </p>
        <p className="text-xs text-gray-500 break-all">{qrPayload}</p>
      </div>

      {/* Polling Status */}
      {isPolling && (
        <div className="flex items-center justify-center gap-2 text-sm text-blue-400">
          <div className="w-2 h-2 bg-blue-400 rounded-full animate-pulse" />
          Waiting for mobile authorization...
        </div>
      )}
    </div>
  );
}
