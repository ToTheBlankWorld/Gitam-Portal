"use client";

import React, { useRef } from "react";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

interface TextRollProps extends React.HTMLAttributes<HTMLDivElement> {
  center?: boolean;
  children: string;
}

const TextRoll = React.forwardRef<HTMLDivElement, TextRollProps>(
  ({ className, children, center = false, ...props }, ref) => {
    const containerRef = useRef<HTMLDivElement>(null);
    const [isHovered, setIsHovered] = React.useState(false);

    const chars = children.split("");

    return (
      <div
        ref={containerRef}
        className={cn(
          "inline-flex cursor-pointer select-none",
          center && "justify-center",
          className
        )}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        {...props}
      >
        {chars.map((char, i) => (
          <motion.span
            key={i}
            initial={{ y: 0 }}
            animate={isHovered ? { y: -24 } : { y: 0 }}
            transition={{
              type: "spring",
              stiffness: 200,
              damping: 20,
              delay: i * 0.02,
            }}
            className="inline-block overflow-hidden leading-none"
            style={{ height: "1em" }}
          >
            <div className="flex flex-col">
              <span className="block">{char}</span>
              <span className="block">{char === " " ? " " : char}</span>
            </div>
          </motion.span>
        ))}
      </div>
    );
  }
);
TextRoll.displayName = "TextRoll";

export { TextRoll };
