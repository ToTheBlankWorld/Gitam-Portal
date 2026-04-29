"use client";

import { LoginForm } from "@/components/auth/login-form";
import { BackgroundLines } from "@/components/ui/background-lines";
import { AnimatedThemeToggler } from "@/components/ui/animated-theme-toggler";
import { TextRoll } from "@/components/ui/text-roll";

export default function HomePage() {
  return (
    <BackgroundLines className="flex items-center justify-center">
      {/* Theme Toggle */}
      <div className="absolute top-4 right-4 z-50">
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
