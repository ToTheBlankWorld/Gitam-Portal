"use client";

import { useState, useEffect, useRef } from "react";
import { Loader2, Copy, CheckCircle2 } from "lucide-react";
import QRCodeStyling from "qr-code-styling";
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
  const qrRef = useRef<HTMLDivElement>(null);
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

  // Render QR code when payload is ready
  useEffect(() => {
    if (!qrPayload || !qrRef.current) return;

    try {
      const qrCode = new QRCodeStyling({
        width: 280,
        height: 280,
        type: "canvas",
        data: qrPayload,
        margin: 10,
        qrOptions: {
          typeNumber: 0,
          mode: "Byte",
          errorCorrectionLevel: "H",
        },
        dotsOptions: {
          type: "dots",
          color: "#3b82f6",
        },
        cornersSquareOptions: {
          type: "square",
          color: "#1e40af",
        },
        cornersDotOptions: {
          type: "dot",
          color: "#1e40af",
        },
        backgroundOptions: {
          color: "#ffffff",
        },
      });

      // Clear previous content
      if (qrRef.current.hasChildNodes()) {
        qrRef.current.innerHTML = "";
      }

      qrCode.append(qrRef.current);
    } catch (error) {
      console.error("[QRDisplay] QR rendering error:", error);
    }
  }, [qrPayload]);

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
    }, 1000);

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
    <div className="space-y-6">
      {/* QR Code Container */}
      <div className="flex justify-center">
        <div className="bg-white p-4 rounded-lg shadow-lg">
          <div ref={qrRef} className="w-72 h-72 flex items-center justify-center" />
        </div>
      </div>

      {/* Token Display */}
      <div className="bg-[#2a2a2a] rounded-lg p-4 w-full">
        <p className="text-xs text-gray-500 mb-2">Token</p>
        <div className="flex items-center gap-2">
          <code className="flex-1 bg-black px-3 py-2 rounded text-xs text-green-400 font-mono break-all">
            {token}
          </code>
          <button
            onClick={copyToken}
            className="p-2 hover:bg-[#3a3a3a] rounded transition-colors"
            title="Copy token"
          >
            {copied ? (
              <CheckCircle2 className="w-4 h-4 text-green-400" />
            ) : (
              <Copy className="w-4 h-4 text-gray-400" />
            )}
          </button>
        </div>
      </div>

      {/* Status */}
      <div className="text-center">
        {isPolling && (
          <div className="flex items-center justify-center gap-2 text-blue-400 text-sm">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Waiting for phone authentication...</span>
          </div>
        )}
        {!isPolling && (
          <p className="text-xs text-gray-500">
            Scan this QR code with your phone to sign in
          </p>
        )}
      </div>
    </div>
  );
}
