"use client";

import { LoginForm } from "@/components/auth/login-form";
import { BackgroundLines } from "@/components/ui/background-lines";

export default function HomePage() {
  return (
    <BackgroundLines className="flex items-center justify-center">
      <div className="relative z-10">
        <LoginForm />
      </div>
    </BackgroundLines>
  );
}
