"use client";

import { useState } from "react";
import { Eye, EyeOff, Phone, Lock, User as UserIcon } from "lucide-react";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";

interface BlurredContactDetailsProps {
  fatherName?: string;
  mobile?: string;
  parentMobile?: string;
  campus?: string;
  isAdmin: boolean;
}

export function BlurredContactDetails({
  fatherName,
  mobile,
  parentMobile,
  campus,
  isAdmin,
}: BlurredContactDetailsProps) {
  const [showDetails, setShowDetails] = useState(false);

  // Use the isAdmin prop passed from parent
  const canViewDetails = isAdmin;

  return (
    <div className="space-y-4">
      {/* Restricted Access Warning */}
      {!canViewDetails && (
        <div className="bg-red-900/20 border border-red-700 rounded-lg p-4 flex items-start gap-3">
          <Lock className="w-5 h-5 text-red-500 mt-0.5 flex-shrink-0" />
          <div>
            <p className="text-red-400 font-semibold text-sm">Access Denied</p>
            <p className="text-red-300 text-xs mt-1">
              Only admins and owners can view contact details
            </p>
          </div>
        </div>
      )}

      {/* Father Name */}
      {fatherName && (
        <div>
          <div className="flex items-center justify-between mb-2">
            <Label className="text-muted-foreground text-sm flex items-center gap-2">
              <UserIcon className="w-4 h-4" />
              Father Name
            </Label>
            {canViewDetails && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowDetails(!showDetails)}
                className="h-6 w-6 p-0"
              >
                {showDetails ? (
                  <Eye className="w-4 h-4" />
                ) : (
                  <EyeOff className="w-4 h-4" />
                )}
              </Button>
            )}
          </div>
          <div
            className={`font-medium transition-all duration-300 ${
              !canViewDetails
                ? "text-gray-400 dark:text-gray-400 light:text-gray-600 select-none"
                : showDetails
                  ? "text-white dark:text-white light:text-gray-900"
                  : "text-gray-400 dark:text-gray-400 light:text-gray-600 select-none"
            }`}
            style={{
              filter: !canViewDetails ? "blur(12px)" : showDetails ? "blur(0px)" : "blur(6px)",
              userSelect: "none",
              pointerEvents: !canViewDetails ? "none" : "auto",
            }}
          >
            {fatherName || "--"}
          </div>
        </div>
      )}

      {/* Student Mobile */}
      {mobile && (
        <div>
          <div className="flex items-center justify-between mb-2">
            <Label className="text-muted-foreground text-sm flex items-center gap-2">
              <Phone className="w-4 h-4" />
              Mobile
            </Label>
            {canViewDetails && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowDetails(!showDetails)}
                className="h-6 w-6 p-0"
              >
                {showDetails ? (
                  <Eye className="w-4 h-4" />
                ) : (
                  <EyeOff className="w-4 h-4" />
                )}
              </Button>
            )}
          </div>
          <div
            className={`font-medium transition-all duration-300 ${
              !canViewDetails
                ? "text-gray-400 dark:text-gray-400 light:text-gray-600 select-none"
                : showDetails
                  ? "text-white dark:text-white light:text-gray-900"
                  : "text-gray-400 dark:text-gray-400 light:text-gray-600 select-none"
            }`}
            style={{
              filter: !canViewDetails ? "blur(12px)" : showDetails ? "blur(0px)" : "blur(6px)",
              userSelect: "none",
              pointerEvents: !canViewDetails ? "none" : "auto",
            }}
          >
            {mobile || "--"}
          </div>
        </div>
      )}

      {/* Parent Mobile */}
      {parentMobile && (
        <div>
          <div className="flex items-center justify-between mb-2">
            <Label className="text-muted-foreground text-sm flex items-center gap-2">
              <Phone className="w-4 h-4" />
              Parent Mobile
            </Label>
            {canViewDetails && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowDetails(!showDetails)}
                className="h-6 w-6 p-0"
              >
                {showDetails ? (
                  <Eye className="w-4 h-4" />
                ) : (
                  <EyeOff className="w-4 h-4" />
                )}
              </Button>
            )}
          </div>
          <div
            className={`font-medium transition-all duration-300 ${
              !canViewDetails
                ? "text-gray-400 dark:text-gray-400 light:text-gray-600 select-none"
                : showDetails
                  ? "text-white dark:text-white light:text-gray-900"
                  : "text-gray-400 dark:text-gray-400 light:text-gray-600 select-none"
            }`}
            style={{
              filter: !canViewDetails ? "blur(12px)" : showDetails ? "blur(0px)" : "blur(6px)",
              userSelect: "none",
              pointerEvents: !canViewDetails ? "none" : "auto",
            }}
          >
            {parentMobile || "--"}
          </div>
        </div>
      )}

      {/* Campus */}
      <div>
        <Label className="text-muted-foreground text-sm">Campus</Label>
        <p className="font-medium">{campus || "--"}</p>
      </div>
    </div>
  );
}
