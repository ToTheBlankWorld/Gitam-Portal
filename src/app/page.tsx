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

      <div className="relative z-10 w-full max-w-md px-4">
        {/* SEO Content - Visible Heading */}
        <div className="mb-8 text-center">
          <h1 className="text-4xl font-bold mb-4 text-foreground">
            GitamRepo
          </h1>
          <p className="text-lg text-muted-foreground mb-2">
            GitamRepo is a student search platform for GITAM University.
          </p>
          <p className="text-sm text-muted-foreground">
            Access your academic information with gitamrepo - your partner for exam success.
          </p>
        </div>

        {/* Login Form */}
        <LoginForm />
      </div>
    </BackgroundLines>
  );
}
