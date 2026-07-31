"use client";

import { motion } from "framer-motion";
import { Trophy, Star, Sparkles } from "lucide-react";

export default function LeaderboardPage() {
  return (
    <div className="min-h-[60vh] flex items-center justify-center">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="text-center max-w-md mx-auto px-6"
      >
        {/* Icon Animation */}
        <motion.div
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ type: "spring", delay: 0.2 }}
          className="relative mb-8"
        >
          <div className="w-24 h-24 mx-auto rounded-full bg-gitamrepo-blue/10 flex items-center justify-center">
            <Trophy className="w-12 h-12 text-gitamrepo-blue" />
          </div>
          <motion.div
            animate={{ rotate: 360 }}
            transition={{ duration: 20, repeat: Infinity, ease: "linear" }}
            className="absolute inset-0"
          >
            <Sparkles className="w-6 h-6 text-gitamrepo-blue/50 absolute -top-2 left-1/2 -translate-x-1/2" />
            <Star className="w-4 h-4 text-gitamrepo-blue/30 absolute top-1/2 -right-2 -translate-y-1/2" />
            <Star className="w-5 h-5 text-gitamrepo-blue/40 absolute bottom-0 left-1/4" />
          </motion.div>
        </motion.div>

        {/* Text */}
        <motion.h1
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.3 }}
          className="text-3xl font-bold text-white dark:text-white light:text-gray-900 mb-3"
        >
          Coming Soon
        </motion.h1>
        
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.4 }}
          className="text-gray-400 mb-6"
        >
          The leaderboard feature is under development. Soon you&apos;ll be able to compete with your peers and track your academic ranking!
        </motion.p>

        {/* Features Preview */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.5 }}
          className="glass rounded-xl p-4 text-left space-y-3"
        >
          <p className="text-sm font-medium text-gray-300">What&apos;s coming:</p>
          <ul className="text-sm text-gray-400 space-y-2">
            <li className="flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-gitamrepo-blue" />
              Attendance rankings
            </li>
            <li className="flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-gitamrepo-blue" />
              CGPA leaderboards
            </li>
            <li className="flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-gitamrepo-blue" />
              Section & branch comparisons
            </li>
            <li className="flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-gitamrepo-blue" />
              Achievement badges
            </li>
          </ul>
        </motion.div>
      </motion.div>
    </div>
  );
}
