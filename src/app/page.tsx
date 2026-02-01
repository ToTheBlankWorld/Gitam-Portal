"use client";

import { LoginForm } from "@/components/auth/login-form";

export default function HomePage() {
  return (
    <div className="min-h-screen bg-[#0d0d0d] flex items-center justify-center">
      {/* Subtle gradient background */}
      <div className="absolute inset-0 bg-gradient-to-b from-[#F7AD19]/5 via-transparent to-transparent" />
      
      {/* Login Form */}
      <div className="relative z-10">
        <LoginForm />
      </div>
    </div>
  );
}
