"use client";

import { motion } from "framer-motion";
import Image from "next/image";
import { cn } from "@/lib/utils";

interface GitamRepoLogoProps {
  size?: "sm" | "md" | "lg" | "xl";
  showText?: boolean;
  animated?: boolean;
  className?: string;
}

const sizeConfig = {
  sm: { width: 100, height: 24 },
  md: { width: 140, height: 32 },
  lg: { width: 180, height: 42 },
  xl: { width: 240, height: 56 },
};

const iconSizeConfig = {
  sm: { width: 24, height: 24 },
  md: { width: 36, height: 36 },
  lg: { width: 48, height: 48 },
  xl: { width: 64, height: 64 },
};

export function GitamRepoLogo({
  size = "md",
  showText = true,
  animated = true,
  className,
}: GitamRepoLogoProps) {
  const config = showText ? sizeConfig[size] : iconSizeConfig[size];
  const logoSrc = showText ? "/gitamrepo_2.svg" : "/gitamrepo_1.svg";

  if (!animated) {
    return (
      <div className={cn("flex items-center", className)}>
        <Image
          src={logoSrc}
          alt="GitamRepo"
          width={config.width}
          height={config.height}
          priority
        />
      </div>
    );
  }

  return (
    <motion.div
      className={cn("flex items-center", className)}
      whileHover={{ scale: 1.02 }}
      transition={{ type: "spring", stiffness: 400, damping: 10 }}
    >
      <motion.div
        whileHover={{ rotate: showText ? 0 : [0, -5, 5, 0] }}
        transition={{ duration: 0.3 }}
      >
        <Image
          src={logoSrc}
          alt="GitamRepo"
          width={config.width}
          height={config.height}
          priority
        />
      </motion.div>
    </motion.div>
  );
}
export function GitamRepoMascot({ className }: { className?: string }) {
  return (
    <motion.div
      className={cn("relative", className)}
      animate={{
        y: [0, -10, 0],
      }}
      transition={{
        duration: 2,
        repeat: Infinity,
        ease: "easeInOut",
      }}
    >
      <Image
        src="/gitamrepo_1.svg"
        alt="GitamRepo Mascot"
        width={120}
        height={120}
        priority
      />
    </motion.div>
  );
}
