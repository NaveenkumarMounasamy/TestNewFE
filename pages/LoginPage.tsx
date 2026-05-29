import React, { useState, MouseEvent } from 'react';
import type { IPublicClientApplication } from '@azure/msal-browser';
import { InteractionStatus } from '@azure/msal-browser';
import { motion, AnimatePresence, useMotionValue, useSpring, useTransform, useMotionTemplate } from 'framer-motion';
import { DEMO_LOGIN_EMAIL } from '../constants/auth';
import { Icons } from '../constants';
import { buildLoginRequest } from '../services/authConfig';

interface LoginPageProps {
  onLogin: (user?: { name: string; avatar: string; role: string }) => void;
  useMsal?: boolean;
  instance?: IPublicClientApplication | null;
  inProgress?: InteractionStatus;
}

const SSO_DELAY_MS = 1200;

export default function LoginPage({ onLogin, useMsal = false, instance = null, inProgress = InteractionStatus.None }: LoginPageProps): React.ReactElement {
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState('');
  const [isCardHovered, setIsCardHovered] = useState(false);

  const validateEmail = (value: string): boolean => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());

  const handleSignIn = () => {
    if (useMsal && instance) {
      setIsSigningIn(true);
      instance.loginRedirect(buildLoginRequest()).catch(() => setIsSigningIn(false));
      return;
    }
    if (isSigningIn) return;
    if (!validateEmail(email)) {
      setEmailError('Please enter a valid work email.');
      return;
    }
    setEmailError('');
    setIsSigningIn(true);
    setTimeout(() => {
      onLogin({ name: email.trim(), avatar: '', role: 'SSO (demo)' });
    }, SSO_DELAY_MS);
  };

  const loading = useMsal ? (isSigningIn || inProgress !== InteractionStatus.None) : isSigningIn;

  // --- Cinematic animation variants ---
  const fadeUp = {
    hidden: { opacity: 0, y: 30 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.8, ease: [0.16, 1, 0.3, 1] } }
  };

  const staggerContainer = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: { staggerChildren: 0.15, delayChildren: 0.2 }
    }
  };

  // --- Premium Interaction Physics (Apple/Linear Style) ---
  const mouseX = useMotionValue(0.5);
  const mouseY = useMotionValue(0.5);

  const handleMouseMove = (e: MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width;
    const y = (e.clientY - rect.top) / rect.height;
    mouseX.set(x);
    mouseY.set(y);
  };

  const handleMouseLeave = () => {
    setIsCardHovered(false);
    // Gracefully return to center
    mouseX.set(0.5);
    mouseY.set(0.5);
  };

  const handleMouseEnter = () => {
    setIsCardHovered(true);
  };

  // Ultra-smooth cinematic springs
  const springConfig = { damping: 40, stiffness: 120, mass: 0.8 };
  const smoothX = useSpring(mouseX, springConfig);
  const smoothY = useSpring(mouseY, springConfig);

  // Subtle 3D perspective tilt
  const rotateX = useTransform(smoothY, [0, 1], [3, -3]);
  const rotateY = useTransform(smoothX, [0, 1], [-3, 3]);

  // Dynamic glare overlay tracking mouse
  const glareX = useTransform(smoothX, [0, 1], [0, 100]);
  const glareY = useTransform(smoothY, [0, 1], [0, 100]);
  const glareBackground = useMotionTemplate`radial-gradient(circle at ${glareX}% ${glareY}%, rgba(255,255,255,0.7) 0%, rgba(255,255,255,0) 60%)`;

  // Dynamic floating shadow offset for physical presence
  const shadowX = useTransform(smoothX, [0, 1], [15, -15]);
  const shadowY = useTransform(smoothY, [0, 1], [15, -15]);
  const dynamicShadow = useMotionTemplate`0px 0px 0px 1px rgba(255,255,255,0.1), ${shadowX}px ${shadowY}px 60px -10px rgba(0,0,0,0.15)`;

  return (
    <div className="relative min-h-screen w-full flex bg-[#f6f6f8] dark:bg-[#0B0A10] overflow-hidden font-sans selection:bg-primary/20">

      {/* Absolute Ambient Background System */}
      <div className="absolute inset-0 z-0 pointer-events-none overflow-hidden">
        <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI0MCIgaGVpZ2h0PSI0MCI+CjxwYXRoIGQ9Ik00MCAwaC0xTTAgNDB2LTFMMCAwIiBmaWxsPSJub25lIiBzdHJva2U9InJnYmEoMTUwLCAxNTAsIDE1MCwgMC4wNSkiIHN0cm9rZS13aWR0aD0iMSIvPgo8L3N2Zz4=')] dark:bg-[url('data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI0MCIgaGVpZ2h0PSI0MCI+CjxwYXRoIGQ9Ik00MCAwaC0xTTAgNDB2LTFMMCAwIiBmaWxsPSJub25lIiBzdHJva2U9InJnYmEoMjU1LCAyNTUsIDI1NSwgMC4wNCkiIHN0cm9rZS13aWR0aD0iMSIvPgo8L3N2Zz4=')] opacity-60 mix-blend-overlay"></div>

        {/* Cinematic Ambient Motion Orbs */}
        <motion.div
          animate={{ scale: [1, 1.15, 1], x: [0, 60, 0], y: [0, -40, 0] }}
          transition={{ duration: 24, repeat: Infinity, ease: "linear" }}
          className="absolute top-[-10%] right-[-5%] w-[60%] h-[60%] rounded-full bg-gradient-to-b from-[#2C097F]/10 to-transparent dark:from-[#2C097F]/30 dark:to-transparent blur-[140px]"
        />
        <motion.div
          animate={{ scale: [1, 1.1, 1], x: [0, -50, 0], y: [0, 50, 0] }}
          transition={{ duration: 30, repeat: Infinity, ease: "linear" }}
          className="absolute bottom-[-20%] left-[-10%] w-[50%] h-[70%] rounded-full bg-gradient-to-t from-indigo-500/10 to-transparent dark:from-indigo-600/20 dark:to-transparent blur-[140px]"
        />
      </div>

      {/* Main Layout Grid */}
      <div className="relative z-10 w-full h-screen grid grid-cols-1 lg:grid-cols-12 px-6 sm:px-12 lg:px-24 py-12">

        {/* Absolute Header */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 1, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
          className="absolute top-10 left-6 sm:left-12 lg:left-24 flex items-center z-50 pointer-events-none"
        >
          <img src="/logo.png" alt="AthenIQ" className="h-24 sm:h-32 lg:h-[150px] w-auto object-contain drop-shadow-xl transition-transform hover:scale-[1.02] duration-700 ease-out -ml-4 sm:-ml-8 lg:-ml-12 -mt-4 sm:-mt-6 lg:-mt-10 pointer-events-auto" />
        </motion.div>

        {/* Left Editorial Section */}
        <div className="hidden lg:flex col-span-7 flex-col justify-center pr-12 lg:pr-24">
          <motion.div variants={staggerContainer} initial="hidden" animate="visible">
            <motion.div variants={fadeUp} className="inline-flex items-center gap-2.5 px-3.5 py-1.5 rounded-md bg-white/40 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-700 dark:text-white/70 text-[11px] font-bold uppercase tracking-[0.2em] mb-8 backdrop-blur-md shadow-sm">
              <span className="w-1.5 h-1.5 rounded-full bg-primary dark:bg-indigo-400 animate-pulse"></span>
              Platform Access
            </motion.div>

            <motion.h1 variants={fadeUp} className="text-5xl xl:text-[4.5rem] font-bold text-slate-900 dark:text-white leading-[1.05] tracking-tighter mb-8">
              Intelligence,<br />
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary to-indigo-500 dark:from-indigo-300 dark:to-purple-300">
                engineered.
              </span>
            </motion.h1>

            <motion.p variants={fadeUp} className="text-lg xl:text-[22px] text-slate-600 dark:text-slate-400 leading-relaxed font-light max-w-xl">
              Authenticate to securely access your organization's unstructured data intelligence, semantic graph, and advanced reasoning models.
            </motion.p>
          </motion.div>
        </div>

        {/* Right Auth Section (Premium Interactive Pane) */}
        <div className="col-span-1 lg:col-span-5 flex items-center justify-center lg:justify-end" style={{ perspective: "1500px" }}>

          <motion.div
            initial={{ opacity: 0, scale: 0.96, filter: 'blur(12px)' }}
            animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
            transition={{ duration: 1, delay: 0.3, ease: [0.16, 1, 0.3, 1] }}
            className="w-full max-w-[440px]"
          >
            {/* 3D Hardware Accelerated Card Wrapper */}
            <motion.div
              onMouseMove={handleMouseMove}
              onMouseLeave={handleMouseLeave}
              onMouseEnter={handleMouseEnter}
              style={{
                rotateX,
                rotateY,
                boxShadow: isCardHovered ? dynamicShadow : '0 16px 40px -8px rgba(0,0,0,0.1)',
                transformStyle: "preserve-3d"
              }}
              className="relative p-10 sm:p-14 rounded-[2.5rem] bg-white/70 dark:bg-[#151022]/40 backdrop-blur-3xl border border-white/80 dark:border-white/10 transition-shadow duration-700 ease-out will-change-transform"
            >

              {/* Dynamic Glare Overlay (mix-blend for glass realism) */}
              <motion.div
                animate={{ opacity: isCardHovered ? 0.4 : 0 }}
                transition={{ duration: 0.5 }}
                className="pointer-events-none absolute inset-0 rounded-[2.5rem] mix-blend-overlay z-50"
                style={{ background: glareBackground }}
              />

              {/* Static top inner edge highlight */}
              <div className="absolute top-0 inset-x-0 h-px bg-gradient-to-r from-transparent via-white/80 dark:via-white/20 to-transparent"></div>

              {/* Card Content - Translated forward in Z-space for parallax effect */}
              <div style={{ transform: "translateZ(30px)" }} className="relative z-10 will-change-transform">

                <div className="mb-10 text-center lg:text-left">
                  <h2 className="text-[26px] font-bold text-slate-900 dark:text-white tracking-tight mb-2">Welcome</h2>
                  <p className="text-[14px] text-slate-500 dark:text-slate-400 font-medium">Continue to your workspace.</p>
                </div>

                <div className="w-full space-y-6">
                  {useMsal ? (
                    /* Premium MSAL SSO Path */
                    <motion.button
                      whileHover={{ scale: 1.015, y: -2 }}
                      whileTap={{ scale: 0.985 }}
                      type="button"
                      onClick={handleSignIn}
                      disabled={loading}
                      className="group relative w-full flex items-center justify-center gap-3.5 bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 hover:border-slate-300 dark:hover:border-white/30 hover:bg-slate-50 dark:hover:bg-white/10 h-[3.5rem] px-4 rounded-[14px] transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed shadow-[0_2px_10px_-4px_rgba(0,0,0,0.05)] hover:shadow-[0_8px_20px_-8px_rgba(0,0,0,0.1)] overflow-hidden"
                    >
                      <div className="absolute inset-0 opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity duration-700 bg-gradient-to-r from-transparent via-white/40 dark:via-white/10 to-transparent translate-x-[-100%] group-hover:translate-x-[100%] ease-in-out"></div>

                      {loading ? (
                        <>
                          <span className="material-symbols-outlined animate-spin text-[20px] text-slate-500 dark:text-slate-400">progress_activity</span>
                          <span className="text-slate-800 dark:text-white font-medium text-[15px]">Authenticating...</span>
                        </>
                      ) : (
                        <>
                          <Icons.Microsoft />
                          <span className="text-slate-800 dark:text-white font-semibold text-[15px]">Continue with Microsoft</span>
                        </>
                      )}
                    </motion.button>
                  ) : (
                    /* Dummy Email Path */
                    <div className="space-y-6">
                      <div className="space-y-2.5">
                        <label htmlFor="email" className="block text-[13px] font-semibold text-slate-700 dark:text-slate-300">
                          Enterprise Email
                        </label>
                        <div className="relative group">
                          <input
                            id="email"
                            type="email"
                            value={email}
                            onChange={(e) => { setEmail(e.target.value); setEmailError(''); }}
                            onKeyDown={(e) => e.key === 'Enter' && handleSignIn()}
                            placeholder={DEMO_LOGIN_EMAIL}
                            disabled={loading}
                            className="w-full pl-4 pr-10 h-[3.5rem] rounded-[14px] border border-slate-200 dark:border-white/10 bg-white/50 dark:bg-black/20 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-primary dark:focus:ring-indigo-400 focus:border-primary dark:focus:border-indigo-400 transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed backdrop-blur-sm shadow-inner"
                          />
                          <div className="absolute inset-y-0 right-0 pr-4 flex items-center pointer-events-none">
                            <span className="material-symbols-outlined text-[18px] text-slate-400 group-focus-within:text-primary dark:group-focus-within:text-indigo-400 transition-colors">mail</span>
                          </div>
                        </div>
                        <AnimatePresence>
                          {emailError && (
                            <motion.p
                              initial={{ opacity: 0, height: 0, marginTop: 0 }}
                              animate={{ opacity: 1, height: 'auto', marginTop: 8 }}
                              exit={{ opacity: 0, height: 0, marginTop: 0 }}
                              className="text-[13px] text-red-500 dark:text-red-400 font-medium"
                            >
                              {emailError}
                            </motion.p>
                          )}
                        </AnimatePresence>
                      </div>
                      <motion.button
                        whileHover={{ scale: 1.015, y: -2 }}
                        whileTap={{ scale: 0.985 }}
                        type="button"
                        onClick={handleSignIn}
                        disabled={loading || !email.trim()}
                        className="group relative w-full flex items-center justify-center gap-2.5 bg-slate-900 dark:bg-white hover:bg-slate-800 dark:hover:bg-slate-100 text-white dark:text-slate-900 h-[3.5rem] px-4 rounded-[14px] font-semibold text-[15px] shadow-[0_4px_20px_-4px_rgba(15,23,42,0.2)] dark:shadow-[0_4px_20px_-4px_rgba(255,255,255,0.2)] transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed overflow-hidden"
                      >
                        <div className="absolute inset-0 opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity duration-700 bg-gradient-to-r from-transparent via-white/10 dark:via-black/5 to-transparent translate-x-[-100%] group-hover:translate-x-[100%] ease-in-out"></div>
                        {loading ? (
                          <>
                            <span className="material-symbols-outlined animate-spin text-[20px]">progress_activity</span>
                            <span>Signing in...</span>
                          </>
                        ) : (
                          <>
                            <span>Continue</span>
                            <span className="material-symbols-outlined text-[18px] group-hover:translate-x-1 transition-transform">arrow_forward</span>
                          </>
                        )}
                      </motion.button>
                    </div>
                  )}
                </div>

                {/* Trust markers / Terms */}
                <div className="mt-12 pt-8 border-t border-slate-200/50 dark:border-white/5 flex flex-col items-center gap-4">
                  <div className="flex items-center gap-1.5 text-slate-400 dark:text-slate-500">
                    <span className="material-symbols-outlined text-[15px]">verified_user</span>
                    <span className="text-[11px] font-bold tracking-widest uppercase">End-to-End Encrypted</span>
                  </div>
                  <p className="text-[11px] text-slate-400/80 dark:text-slate-500 text-center leading-relaxed max-w-[280px]">
                    By continuing, you agree to AthenIQ's <a href="#" className="text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 transition-colors underline decoration-slate-300 dark:decoration-slate-700 underline-offset-4">Terms</a> and <a href="#" className="text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 transition-colors underline decoration-slate-300 dark:decoration-slate-700 underline-offset-4">Privacy Policy</a>.
                  </p>
                </div>

              </div>
            </motion.div>
          </motion.div>
        </div>
      </div>
    </div>
  );
}
