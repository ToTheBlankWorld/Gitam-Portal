"use client";

import { LoginForm } from "@/components/auth/login-form";
import { BackgroundLines } from "@/components/ui/background-lines";
import { AnimatedThemeToggler } from "@/components/ui/animated-theme-toggler";
import { TextRoll } from "@/components/ui/text-roll";

export default function HomePage() {
  return (
    // py-12 rather than centring alone: on a short phone screen the card is
    // taller than the viewport, and a flex-centred child that overflows gets
    // clipped at the top with no way to scroll to it.
    <BackgroundLines className="flex items-center justify-center py-12">
      {/* Theme Toggle */}
      <div
        className="absolute right-4 z-50"
        style={{ top: "max(1rem, env(safe-area-inset-top))" }}
      >
        <AnimatedThemeToggler />
      </div>

      <div className="relative z-10 w-full max-w-md px-4">
        {/* GitamRepo Title with TextRoll Animation */}
        <div className="mb-8 text-center">
          <TextRoll className="text-4xl font-bold text-foreground">
            GitamRepo
          </TextRoll>
        </div>

        {/* Login Form */}
        <LoginForm />
      </div>
    </BackgroundLines>
  );
}
