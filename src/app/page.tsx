"use client";

import { LoginForm } from "@/components/auth/login-form";
import { BackgroundLines } from "@/components/ui/background-lines";
import { AnimatedThemeToggler } from "@/components/ui/animated-theme-toggler";
import { Wordmark } from "@/components/brand/wordmark";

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
        {/* GitamRepo wordmark - display face, sheen and bloom in globals.css */}
        <div className="mb-8 text-center">
          <Wordmark className="text-4xl sm:text-5xl" />
        </div>

        {/* Login Form */}
        <LoginForm />
      </div>
    </BackgroundLines>
  );
}
