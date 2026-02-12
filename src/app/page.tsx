"use client";

import { LoginForm } from "@/components/auth/login-form";
import { BackgroundLines } from "@/components/ui/background-lines";
import { AnimatedThemeToggler } from "@/components/ui/animated-theme-toggler";

export default function HomePage() {
  return (
    <BackgroundLines className="flex items-center justify-center">
      {/* Theme Toggle */}
      <div className="absolute top-4 right-4 z-50">
        <AnimatedThemeToggler />
      </div>

      <div className="relative z-10">
        <LoginForm />
      </div>
    </BackgroundLines>
  );
}
