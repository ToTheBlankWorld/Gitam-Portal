"use client";

import { motion, useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";

interface WordmarkProps {
  /** Rendered text. Kept a prop so other shells can reuse the mark. */
  text?: string;
  className?: string;
}

/**
 * The GitamRepo wordmark: a Space Grotesk face under a metallic gradient that
 * sweeps across it, sitting on a soft blue bloom.
 *
 * The reveal is a clip-path wipe on a wrapper *around* the gradient element,
 * not a per-letter transform inside it. `background-clip: text` folds
 * descendant text into its clip region, and a transformed descendant gets
 * promoted to its own layer - the letters would drop out of the clip and
 * render invisible mid-animation. Wiping from outside leaves the gradient one
 * continuous band across the whole word, which is the point of the effect.
 */
export function Wordmark({ text = "GitamRepo", className }: WordmarkProps) {
  const reduceMotion = useReducedMotion();

  return (
    <motion.span
      className={cn("brand-wordmark", className)}
      initial={reduceMotion ? false : { opacity: 0, y: 14, filter: "blur(10px)" }}
      animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
      transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
      whileHover={reduceMotion ? undefined : { scale: 1.03 }}
    >
      <span className="brand-wordmark-glow" aria-hidden>
        {text}
      </span>

      <motion.span
        className="brand-wordmark-face"
        initial={reduceMotion ? false : { clipPath: "inset(0 100% 0 0)" }}
        animate={{ clipPath: "inset(0 0% 0 0)" }}
        transition={{ duration: 0.9, delay: 0.15, ease: [0.22, 1, 0.36, 1] }}
      >
        {text}
      </motion.span>
    </motion.span>
  );
}
