import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Newspaper, Mountain } from 'lucide-react';

interface SplashProps {
  onComplete: () => void;
  developerProfile?: any;
}

export default function Splash({ onComplete, developerProfile }: SplashProps) {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => {
      setVisible(false);
      setTimeout(onComplete, 600); // Wait for exit animation to complete
    }, 2200);

    return () => clearTimeout(timer);
  }, [onComplete]);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          id="splash-screen"
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-slate-900 text-white select-none"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.5, ease: 'easeInOut' }}
        >
          {/* Decorative mountain background elements */}
          <div className="absolute inset-0 opacity-10 bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-sky-400 via-slate-900 to-slate-950 pointer-events-none" />
          
          <div className="relative flex flex-col items-center">
            {/* Animated Logo */}
            <motion.div
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ delay: 0.2, duration: 0.8, type: 'spring' }}
              className="relative flex items-center justify-center w-24 h-24 rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-700 shadow-2xl shadow-blue-500/20"
            >
              <Newspaper className="w-12 h-12 text-white" />
              <div className="absolute -bottom-1 -right-1 p-1 bg-slate-950 rounded-lg border border-slate-800">
                <Mountain className="w-4 h-4 text-blue-400" />
              </div>
            </motion.div>

            {/* Brand Name */}
            <motion.h1
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.5, duration: 0.6 }}
              className="mt-6 text-4xl font-extrabold tracking-widest text-transparent bg-clip-text bg-gradient-to-r from-white via-slate-100 to-blue-400 font-sans"
            >
              GB NEWS
            </motion.h1>

            {/* Tagline */}
            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.8 }}
              transition={{ delay: 0.8, duration: 0.6 }}
              className="mt-2 text-sm font-medium tracking-wider text-slate-400 font-mono"
            >
              The Voice of Gilgit-Baltistan
            </motion.p>
          </div>

          {/* Loader bar */}
          <div className="w-48 h-1 bg-slate-800 rounded-full mt-12 overflow-hidden relative">
            <motion.div
              className="h-full bg-gradient-to-r from-blue-600 to-sky-400"
              initial={{ width: '0%' }}
              animate={{ width: '100%' }}
              transition={{ duration: 1.8, ease: 'easeInOut' }}
            />
          </div>

          {/* Founder Credit */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 0.6, y: 0 }}
            transition={{ delay: 1.2, duration: 0.6 }}
            className="absolute bottom-8 text-center text-xs text-slate-500"
          >
            <p className="font-sans">{developerProfile?.designation || "Founder & Lead Developer"}</p>
            <p className="font-mono text-slate-400 mt-1">{developerProfile?.fullName || "Muhammad Yasir Lone"}</p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
