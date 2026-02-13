"use client";

import { useState, useEffect } from "react";
import { Loader2, Copy, CheckCircle2 } from "lucide-react";
import QRCode from "qrcode.react";
import { useToast } from "@/hooks/use-toast";

interface QRSignInProps {
  onAuthSuccess: (email: string, session: any) => void;
  onError: (error: string) => void;
}

export function QRSignIn({ onAuthSuccess, onError }: QRSignInProps) {
  const [sessionId, setSessionId] = useState<string>("");
  const [qrPayload, setQrPayload] = useState<string>("");
  const [isLoading, setIsLoading] = useState(true);
  const [isPolling, setIsPolling] = useState(false);
  const [copied, setCopied] = useState(false);
  const { toast } = useToast();

  // Generate QR session on mount
  useEffect(() => {
    const generateQRSession = async () => {
      try {
        const response = await fetch("/api/auth/qr/generate", {
          method: "POST",
        });

        if (!response.ok) throw new Error("Failed to generate QR session");

        const data = await response.json();
        setSessionId(data.sessionId);
        setQrPayload(data.qrPayload);
        setIsLoading(false);
        setIsPolling(true);

        // Start polling for verification
        pollForVerification(data.sessionId);
      } catch (error) {
        console.error("[QRSignIn] Generate error:", error);
        onError("Failed to generate QR code");
        setIsLoading(false);
      }
    };

    generateQRSession();
  }, [onError]);

  const pollForVerification = async (sid: string) => {
    const pollInterval = setInterval(async () => {
      try {
        const response = await fetch(`/api/auth/qr/status/${sid}`);
        const data = await response.json();

        console.log("[QRSignIn] Poll response:", {
          isVerified: data.isVerified,
          hasSession: !!data.session,
          userEmail: data.userEmail,
        });

        if (data.isVerified && data.session) {
          clearInterval(pollInterval);
          setIsPolling(false);
          
          console.log("[QRSignIn] QR verification success, passing session to callback");
          // Success! Call the callback with full session
          onAuthSuccess(data.userEmail, data.session);
        }
      } catch (error) {
        console.error("[QRSignIn] Poll error:", error);
      }
    }, 1000); // Poll every second

    // Stop polling after 10 minutes
    setTimeout(() => {
      clearInterval(pollInterval);
      setIsPolling(false);
      if (sessionId) {
        onError("QR session expired");
      }
    }, 10 * 60 * 1000);
  };

  const copyToClipboard = () => {
    if (sessionId) {
      navigator.clipboard.writeText(sessionId);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="space-y-4">
      {/* QR Code Container */}
      <div className="bg-[#252525] border border-[#3a3a3a] rounded-xl p-6 flex flex-col items-center space-y-4">
        {isLoading ? (
          <div className="w-full h-64 flex items-center justify-center">
            <Loader2 className="w-8 h-8 text-blue-400 animate-spin" />
          </div>
        ) : (
          <>
            {/* QR Code */}
            <div className="bg-white p-4 rounded-lg">
              <QRCode 
                value={qrPayload} 
                size={200} 
                level="H"
                includeMargin={true}
              />
            </div>

            {/* Instructions */}
            <div className="text-center space-y-2 w-full">
              <p className="text-sm text-gray-400">
                Scan with your phone to sign in
              </p>
              
              {/* Session ID */}
              <div className="flex items-center justify-center gap-2 bg-[#1a1a1a] p-3 rounded-lg">
                <code className="text-xs font-mono text-blue-400 flex-1 break-all">
                  {sessionId.substring(0, 12)}...
                </code>
                <button
                  onClick={copyToClipboard}
                  className="p-1 hover:bg-[#2a2a2a] rounded transition-colors"
                  title="Copy session ID"
                >
                  {copied ? (
                    <CheckCircle2 className="w-4 h-4 text-green-400" />
                  ) : (
                    <Copy className="w-4 h-4 text-gray-400" />
                  )}
                </button>
              </div>

              {/* Status */}
              {isPolling && (
                <div className="flex items-center justify-center gap-2 text-xs text-green-400">
                  <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse"></div>
                  Waiting for mobile confirmation...
                </div>
              )}
            </div>
          </>
        )}
      </div>

      {/* Info Box */}
      <div className="bg-blue-500/10 border border-blue-500/20 rounded-lg p-3 text-xs text-blue-400 space-y-1">
        <p className="font-semibold">📱 How it works:</p>
        <ul className="space-y-1 text-gray-400">
          <li>• Open this link on your mobile phone: <span className="text-blue-400">/auth/qr-login</span></li>
          <li>• Tap "Sign in with Google"</li>
          <li>• Select your GITAM account</li>
          <li>• You'll be logged in automatically on both devices</li>
        </ul>
      </div>
    </div>
  );
}
