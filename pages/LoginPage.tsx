import React, { useState, MouseEvent } from 'react';
import type { IPublicClientApplication } from '@azure/msal-browser';
import { InteractionStatus } from '@azure/msal-browser';
import { motion, AnimatePresence, useMotionValue, useSpring, useTransform, useMotionTemplate } from 'framer-motion';
import { DEMO_LOGIN_EMAIL, ADMIN_TEST_EMAIL } from '../constants/auth';
import { Icons } from '../constants';
import { buildLoginRequest } from '../services/authConfig';
import { IS_MOCK_MODE } from '../components/MsalRoot';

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
    // AUTH_MODE=MOCK: clicking the SSO button auto-logins as admin@atheniq.dev.
    // No Azure redirect — simulates a successful SSO response locally.
    if (IS_MOCK_MODE) {
      if (isSigningIn) return;
      setIsSigningIn(true);
      setTimeout(() => {
        onLogin({ name: ADMIN_TEST_EMAIL, avatar: '', role: 'Admin (mock)' });
      }, SSO_DELAY_MS);
      return;
    }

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

  const loading = IS_MOCK_MODE
    ? isSigningIn
    : useMsal ? (isSigningIn || inProgress !== InteractionStatus.None) : isSigningIn;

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

  // --- Premium Interaction Physics ---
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
    mouseX.set(0.5);
    mouseY.set(0.5);
  };

  const handleMouseEnter = () => {
    setIsCardHovered(true);
  };

  const springConfig = { damping: 40, stiffness: 120, mass: 0.8 };
  const smoothX = useSpring(mouseX, springConfig);
  const smoothY = useSpring(mouseY, springConfig);

  const rotateX = useTransform(smoothY, [0, 1], [3, -3]);
  const rotateY = useTransform(smoothX, [0, 1], [-3, 3]);

  const glareX = useTransform(smoothX, [0, 1], [0, 100]);
  const glareY = useTransform(smoothY, [0, 1], [0, 100]);
  const glareBackground = useMotionTemplate`radial-gradient(circle at ${glareX}% ${glareY}%, rgba(255,255,255,0.7) 0%, rgba(255,255,255,0) 60%)`;

  const shadowX = useTransform(smoothX, [0, 1], [15, -15]);
  const shadowY = useTransform(smoothY, [0, 1], [15, -15]);
  const dynamicShadow = useMotionTemplate`0px 0px 0px 1px rgba(255,255,255,0.1), ${shadowX}px ${shadowY}px 80px -10px rgba(0,0,0,0.15)`;

  return (
    <div className="relative min-h-screen w-full flex bg-[#f6f6f8] dark:bg-[#0B0A10] overflow-hidden font-sans selection:bg-primary/20">

      {/* Absolute Ambient Background System */}
      <div className="absolute inset-0 z-0 pointer-events-none overflow-hidden">
        <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI0MCIgaGVpZ2h0PSI0MCI+CjxwYXRoIGQ9Ik00MCAwaC0xTTAgNDB2LTFMMCAwIiBmaWxsPSJub25lIiBzdHJva2U9InJnYmEoMTUwLCAxNTAsIDE1MCwgMC4wNSkiIHN0cm9rZS13aWR0aD0iMSIvPgo8L3N2Zz4=')] dark:bg-[url('data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI0MCIgaGVpZ2h0PSI0MCI+CjxwYXRoIGQ9Ik00MCAwaC0xTTAgNDB2LTFMMCAwIiBmaWxsPSJub25lIiBzdHJva2U9InJnYmEoMjU1LCAyNTUsIDI1NSwgMC4wNCkiIHN0cm9rZS13aWR0aD0iMSIvPgo8L3N2Zz4=')] opacity-60 mix-blend-overlay"></div>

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

      {/* Main Layout Grid - Scaled up padding for native 100% zoom immersion */}
      <div className="relative z-10 w-full h-screen grid grid-cols-1 lg:grid-cols-12 px-8 sm:px-16 lg:px-32 py-16">

        {/* Absolute Header */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 1, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
          className="absolute top-12 left-8 sm:left-16 lg:left-32 flex items-center z-50 pointer-events-none"
        >
          <img src="/logo.png" alt="AthenIQ" className="h-28 sm:h-40 lg:h-[180px] w-auto object-contain drop-shadow-2xl transition-transform hover:scale-[1.02] duration-700 ease-out -ml-6 sm:-ml-12 lg:-ml-16 -mt-6 sm:-mt-10 lg:-mt-12 pointer-events-auto" />
        </motion.div>

        {/* Left Editorial Section */}
        <div className="hidden lg:flex col-span-7 flex-col justify-center pr-16 lg:pr-32">
          <motion.div variants={staggerContainer} initial="hidden" animate="visible">

            <motion.div variants={fadeUp} className="inline-flex items-center gap-3 px-4 py-2 rounded-lg bg-white/40 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-700 dark:text-white/70 text-[13px] font-bold uppercase tracking-[0.25em] mb-10 backdrop-blur-md shadow-sm">
              <span className="w-2 h-2 rounded-full bg-primary dark:bg-indigo-400 animate-pulse"></span>
              Platform Access
            </motion.div>

            <motion.h1 variants={fadeUp} className="text-6xl xl:text-[5.5rem] font-bold text-slate-900 dark:text-white leading-[1.08] tracking-tighter mb-10">
              Intelligence,<br />
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary to-indigo-500 dark:from-indigo-300 dark:to-purple-300">
                engineered.
              </span>
            </motion.h1>

            <motion.p variants={fadeUp} className="text-xl xl:text-[26px] text-slate-600 dark:text-slate-400 leading-relaxed font-light max-w-2xl">
              Authenticate to securely access your organization's unstructured data intelligence, semantic graph, and advanced reasoning models.
            </motion.p>
          </motion.div>
        </div>

        {/* Right Auth Section */}
        <div className="col-span-1 lg:col-span-5 flex items-center justify-center lg:justify-end" style={{ perspective: "2000px" }}>

          <motion.div
            initial={{ opacity: 0, scale: 0.96, filter: 'blur(16px)' }}
            animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
            transition={{ duration: 1, delay: 0.3, ease: [0.16, 1, 0.3, 1] }}
            className="w-full max-w-[500px]"
          >
            {/* 3D Hardware Accelerated Card Wrapper */}
            <motion.div
              onMouseMove={handleMouseMove}
              onMouseLeave={handleMouseLeave}
              onMouseEnter={handleMouseEnter}
              style={{
                rotateX,
                rotateY,
                boxShadow: isCardHovered ? dynamicShadow : '0 24px 60px -12px rgba(0,0,0,0.1)',
                transformStyle: "preserve-3d"
              }}
              className="relative p-12 sm:p-16 rounded-[3rem] bg-white/70 dark:bg-[#151022]/40 backdrop-blur-3xl border border-white/80 dark:border-white/10 transition-shadow duration-700 ease-out will-change-transform"
            >

              <motion.div
                animate={{ opacity: isCardHovered ? 0.35 : 0 }}
                transition={{ duration: 0.5 }}
                className="pointer-events-none absolute inset-0 rounded-[3rem] mix-blend-overlay z-50"
                style={{ background: glareBackground }}
              />

              <div className="absolute top-0 inset-x-0 h-px bg-gradient-to-r from-transparent via-white/80 dark:via-white/20 to-transparent"></div>

              <div style={{ transform: "translateZ(40px)" }} className="relative z-10 will-change-transform">

                <div className="mb-12 text-center lg:text-left">
                  <h2 className="text-[32px] font-bold text-slate-900 dark:text-white tracking-tight mb-3">Welcome</h2>
                  <p className="text-[16px] text-slate-500 dark:text-slate-400 font-medium">Continue to your workspace.</p>
                </div>

                <div className="w-full space-y-8">
                  {/* Show SSO button in MOCK mode (simulates Microsoft login) or real MSAL mode */}
                  {(IS_MOCK_MODE || useMsal) ? (
                    <motion.button
                      whileHover={{ scale: 1.02, y: -2 }}
                      whileTap={{ scale: 0.98 }}
                      type="button"
                      onClick={handleSignIn}
                      disabled={loading}
                      className="group relative w-full flex items-center justify-center gap-4 bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 hover:border-slate-300 dark:hover:border-white/30 hover:bg-slate-50 dark:hover:bg-white/10 h-[4.25rem] px-5 rounded-[1.25rem] transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed shadow-[0_2px_12px_-4px_rgba(0,0,0,0.05)] hover:shadow-[0_12px_24px_-8px_rgba(0,0,0,0.1)] overflow-hidden"
                    >
                      <div className="absolute inset-0 opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity duration-700 bg-gradient-to-r from-transparent via-white/40 dark:via-white/10 to-transparent translate-x-[-100%] group-hover:translate-x-[100%] ease-in-out"></div>

                      {loading ? (
                        <>
                          <span className="material-symbols-outlined animate-spin text-[24px] text-slate-500 dark:text-slate-400">progress_activity</span>
                          <span className="text-slate-800 dark:text-white font-semibold text-[17px]">Authenticating...</span>
                        </>
                      ) : (
                        <>
                          <Icons.Microsoft />
                          <span className="text-slate-800 dark:text-white font-semibold text-[17px]">Continue with Microsoft</span>
                        </>
                      )}
                    </motion.button>
                  ) : (
                    <div className="space-y-7">
                      <div className="space-y-3">
                        <label htmlFor="email" className="block text-[15px] font-semibold text-slate-700 dark:text-slate-300">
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
                            className="w-full pl-5 pr-12 h-[4.25rem] rounded-[1.25rem] border border-slate-200 dark:border-white/10 bg-white/50 dark:bg-black/20 text-slate-900 dark:text-white placeholder-slate-400 text-[17px] focus:outline-none focus:ring-2 focus:ring-primary dark:focus:ring-indigo-400 focus:border-primary dark:focus:border-indigo-400 transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed backdrop-blur-sm shadow-inner"
                          />
                          <div className="absolute inset-y-0 right-0 pr-5 flex items-center pointer-events-none">
                            <span className="material-symbols-outlined text-[20px] text-slate-400 group-focus-within:text-primary dark:group-focus-within:text-indigo-400 transition-colors">mail</span>
                          </div>
                        </div>
                        <AnimatePresence>
                          {emailError && (
                            <motion.p
                              initial={{ opacity: 0, height: 0, marginTop: 0 }}
                              animate={{ opacity: 1, height: 'auto', marginTop: 10 }}
                              exit={{ opacity: 0, height: 0, marginTop: 0 }}
                              className="text-[14px] text-red-500 dark:text-red-400 font-medium"
                            >
                              {emailError}
                            </motion.p>
                          )}
                        </AnimatePresence>
                      </div>
                      <motion.button
                        whileHover={{ scale: 1.02, y: -2 }}
                        whileTap={{ scale: 0.98 }}
                        type="button"
                        onClick={handleSignIn}
                        disabled={loading || !email.trim()}
                        className="group relative w-full flex items-center justify-center gap-3 bg-slate-900 dark:bg-white hover:bg-slate-800 dark:hover:bg-slate-100 text-white dark:text-slate-900 h-[4.25rem] px-5 rounded-[1.25rem] font-bold text-[17px] shadow-[0_6px_24px_-4px_rgba(15,23,42,0.2)] dark:shadow-[0_6px_24px_-4px_rgba(255,255,255,0.2)] transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed overflow-hidden"
                      >
                        <div className="absolute inset-0 opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity duration-700 bg-gradient-to-r from-transparent via-white/10 dark:via-black/5 to-transparent translate-x-[-100%] group-hover:translate-x-[100%] ease-in-out"></div>
                        {loading ? (
                          <>
                            <span className="material-symbols-outlined animate-spin text-[24px]">progress_activity</span>
                            <span>Signing in...</span>
                          </>
                        ) : (
                          <>
                            <span>Continue</span>
                            <span className="material-symbols-outlined text-[20px] group-hover:translate-x-1.5 transition-transform">arrow_forward</span>
                          </>
                        )}
                      </motion.button>
                    </div>
                  )}
                </div>

                {/* Trust markers / Terms */}
                <div className="mt-14 pt-8 border-t border-slate-200/50 dark:border-white/5 flex flex-col items-center gap-4">
                  <div className="flex items-center gap-2 text-slate-400 dark:text-slate-500">
                    <span className="material-symbols-outlined text-[18px]">verified_user</span>
                    <span className="text-[13px] font-bold tracking-[0.15em] uppercase">End-to-End Encrypted</span>
                  </div>
                  <p className="text-[13px] text-slate-400/80 dark:text-slate-500 text-center leading-relaxed max-w-[340px]">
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
