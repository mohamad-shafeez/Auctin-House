// client/src/pages/LoginRegister.jsx
import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Mail, Lock, User, ArrowRight, Egg, Phone, RefreshCw } from 'lucide-react';

import './Login.css';

// Firebase Imports
import { auth, googleProvider } from '../firebase';
import { 
  createUserWithEmailAndPassword,
  updateProfile,
  signInWithEmailAndPassword, 
  sendPasswordResetEmail,
  signInWithPopup,
  RecaptchaVerifier,
  signInWithPhoneNumber
} from 'firebase/auth';

const LoginRegister = () => {
  // view states: 'login', 'register', 'forgot', 'phone'
  const [view, setView] = useState('login'); 
  
  // Form States
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState(''); 
  const [phoneNumber, setPhoneNumber] = useState('');
  const [otp, setOtp] = useState('');
  
  // Auth & UI States
  const [message, setMessage] = useState({ type: '', text: '' });
  const [isLoading, setIsLoading] = useState(false);
  const [showOtpInput, setShowOtpInput] = useState(false);
  const [confirmationResult, setConfirmationResult] = useState(null);

  // --- SYNC WITH MONGODB BACKEND ---
  const syncUserWithBackend = async (firebaseUser, additionalData = {}) => {
    try {
      const response = await fetch('http://localhost:5000/api/auth/sync', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          uid: firebaseUser.uid,
          name: additionalData.name || firebaseUser.displayName || 'Lucky Player',
          email: firebaseUser.email || '',
          phoneNumber: additionalData.phoneNumber || firebaseUser.phoneNumber || '',
          avatar: firebaseUser.photoURL || 'https://www.svgrepo.com/show/382106/male-avatar-boy-face-man-user-9.svg',
        }),
      });
      
      const dbUser = await response.json();
      console.log("✅ User synced with MongoDB:", dbUser);
    } catch (error) {
      console.error("❌ Error syncing with backend:", error);
    }
  };

  // --- EMAIL/PASSWORD AUTH ---
  const handleEmailRegister = async (e) => {
    e.preventDefault();
    setIsLoading(true);
    try {
      const userCredential = await createUserWithEmailAndPassword(auth, email, password);
      await updateProfile(userCredential.user, { displayName: name });
      await syncUserWithBackend(userCredential.user, { name }); // Sync right away
    } catch (error) {
      setMessage({ text: error.message, type: 'error' });
    } finally {
      setIsLoading(false);
    }
  };

  const handleEmailLogin = async (e) => {
    e.preventDefault();
    setIsLoading(true);
    try {
      const cred = await signInWithEmailAndPassword(auth, email, password);
      await syncUserWithBackend(cred.user);
      setMessage({ type: 'success', text: 'Login successful! Redirecting...' });
    } catch (error) {
      setMessage({ type: 'error', text: "Invalid credentials. Please try again." });
    } finally {
      setIsLoading(false);
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    if(!email) return setMessage({ type: 'error', text: 'Please enter your email.' });
    try {
      await sendPasswordResetEmail(auth, email);
      setMessage({ type: 'success', text: 'Password reset link sent!' });
    } catch (error) {
      setMessage({ type: 'error', text: error.message });
    }
  };

  // --- GOOGLE AUTH ---
  const handleGoogleLogin = async () => {
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      await syncUserWithBackend(cred.user);
      setMessage({ type: 'success', text: 'Google Login successful!' });
    } catch (error) {
      setMessage({ type: 'error', text: error.message });
    }
  };

  // --- SECURE PHONE AUTH (OTP) ---
  useEffect(() => {
    // Initialize invisible recaptcha immediately when component loads
    if (!window.recaptchaVerifier) {
      window.recaptchaVerifier = new RecaptchaVerifier(auth, 'recaptcha-container', {
        size: 'invisible',
      });
    }
  }, []);

  const handleSendOtp = async (e) => {
    e.preventDefault();
    if (!phoneNumber || phoneNumber.length < 10) {
      setMessage({ type: 'error', text: '❌ Enter a valid 10-digit number.' });
      return;
    }

    setIsLoading(true);
    setMessage({ type: '', text: '' });
    
    try {
      const appVerifier = window.recaptchaVerifier;
      // Guarantee the +91 prefix for Indian numbers if omitted
      const formattedPhone = phoneNumber.startsWith('+') ? phoneNumber : `+91${phoneNumber}`;
      
      const confirmation = await signInWithPhoneNumber(auth, formattedPhone, appVerifier);
      setConfirmationResult(confirmation);
      setShowOtpInput(true);
      setMessage({ type: 'success', text: '✅ OTP sent securely to your phone!' });
    } catch (error) {
      console.error(error);
      setMessage({ type: 'error', text: "❌ Failed to send OTP. Try again." });
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    if (!otp || otp.length < 6) return;

    setIsLoading(true);
    try {
      const cred = await confirmationResult.confirm(otp);
      // Sync phone number to MongoDB so admin can see it!
      await syncUserWithBackend(cred.user, { phoneNumber: phoneNumber });
      setMessage({ type: 'success', text: '✅ Verified successfully!' });
    } catch (error) {
      setMessage({ type: 'error', text: '❌ Invalid OTP. Try again.' });
    } finally {
      setIsLoading(false);
    }
  };

  // Animation variants
  const slideVariants = {
    hidden: { opacity: 0, x: 20 },
    visible: { opacity: 1, x: 0, transition: { duration: 0.3, ease: "easeOut" } },
    exit: { opacity: 0, x: -20, transition: { duration: 0.2 } }
  };

  return (
    <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4 relative overflow-hidden">
      
      {/* Background Animated Elements */}
      <motion.div 
        animate={{ y: [0, -20, 0], rotate: [0, 5, -5, 0] }} 
        transition={{ repeat: Infinity, duration: 4 }}
        className="absolute top-10 left-10 text-blue-800/20"
      >
        <Egg size={120} />
      </motion.div>

      {/* Invisible Recaptcha required by Firebase */}
      <div id="recaptcha-container"></div>

      <div className="bg-slate-800 rounded-2xl shadow-2xl shadow-blue-900/50 w-full max-w-4xl flex flex-col md:flex-row overflow-hidden z-10 border border-slate-700">
        
        {/* Left Side: Branding/Identity */}
        <div className="w-full md:w-1/2 bg-slate-900/50 p-8 md:p-12 flex flex-col items-center justify-center text-center border-b md:border-b-0 md:border-r border-slate-700">
          <motion.div initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} className="mb-6">
            <motion.div whileHover={{ scale: 1.05 }} className="w-32 h-32 md:w-48 md:h-48 bg-slate-800 rounded-full flex items-center justify-center border-4 border-slate-700 z-10 shadow-2xl">
              <span className="text-5xl md:text-6xl">⚖️</span>
            </motion.div>
          </motion.div>

          <motion.h2 initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="text-3xl md:text-4xl font-bold text-white mb-4 z-10 tracking-wide">
            Auction House
          </motion.h2>
          
          <motion.p initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.1 }} className="text-blue-200 mb-2 z-10 max-w-xs">
            Enter the live bidding room. Secure your tokens, place your bids, and claim exclusive items in real-time.
          </motion.p>
          
          <div className="mt-4 flex gap-2">
            <span className="h-1 w-8 bg-blue-500 rounded-full"></span>
            <span className="h-1 w-8 bg-slate-700 rounded-full"></span>
            <span className="h-1 w-8 bg-slate-700 rounded-full"></span>
          </div>
        </div>

        {/* Right Side: Forms */}
        <div className="w-full md:w-1/2 p-8 md:p-12 flex flex-col justify-center bg-slate-800">
          
          {message.text && (
            <motion.div initial={{opacity:0}} animate={{opacity:1}} className={`mb-4 p-3 rounded text-sm text-center font-bold ${message.type === 'error' ? 'bg-red-500/20 text-red-400' : 'bg-green-500/20 text-green-400'}`}>
              {message.text}
            </motion.div>
          )}

          <AnimatePresence mode="wait">
            
            {/* --- LOGIN VIEW --- */}
            {view === 'login' && (
              <motion.div key="login" variants={slideVariants} initial="hidden" animate="visible" exit="exit">
                <h3 className="text-2xl font-bold text-white mb-6">Welcome Back</h3>
                
                {/* Social Logins */}
                <div className="flex gap-4 mb-6">
                  <button onClick={handleGoogleLogin} className="flex-1 bg-white text-slate-800 font-semibold py-2 rounded-lg flex justify-center items-center gap-2 hover:bg-gray-100 transition shadow-lg">
                    <img src="https://www.svgrepo.com/show/475656/google-color.svg" alt="Google" className="w-5 h-5" /> Google
                  </button>
                  <button onClick={() => setView('phone')} className="flex-1 bg-slate-700 text-white font-semibold py-2 rounded-lg flex justify-center items-center gap-2 hover:bg-slate-600 transition border border-slate-600">
                    <Phone size={18} /> Phone
                  </button>
                </div>

                <div className="flex items-center mb-6">
                  <div className="flex-grow border-t border-slate-700"></div>
                  <span className="px-3 text-slate-500 text-xs uppercase tracking-widest font-bold">or email</span>
                  <div className="flex-grow border-t border-slate-700"></div>
                </div>

                <form onSubmit={handleEmailLogin} className="space-y-4">
                  <div className="relative">
                    <Mail className="absolute left-3 top-3.5 text-slate-400" size={18} />
                    <input type="email" required onChange={(e) => setEmail(e.target.value)} placeholder="Email Address" className="w-full bg-slate-900/50 border border-slate-700 text-white rounded-lg py-3 pl-10 pr-4 focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all" />
                  </div>
                  <div className="relative">
                    <Lock className="absolute left-3 top-3.5 text-slate-400" size={18} />
                    <input type="password" required onChange={(e) => setPassword(e.target.value)} placeholder="Password" className="w-full bg-slate-900/50 border border-slate-700 text-white rounded-lg py-3 pl-10 pr-4 focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all" />
                  </div>
                  
                  <div className="flex justify-end">
                    <button type="button" onClick={() => setView('forgot')} className="text-sm text-blue-400 hover:text-blue-300 transition-colors">Forgot Password?</button>
                  </div>

                  <button disabled={isLoading} type="submit" className="w-full bg-blue-600 hover:bg-blue-500 text-white font-bold py-3 rounded-lg flex justify-center items-center gap-2 transition-all shadow-lg shadow-blue-900/20 disabled:opacity-50 active:scale-95">
                    {isLoading ? <RefreshCw className="animate-spin" size={20} /> : 'Login'} <ArrowRight size={20} />
                  </button>
                </form>
                <p className="mt-8 text-center text-slate-400 text-sm">
                  New here? <button onClick={() => setView('register')} className="text-blue-400 font-bold hover:underline">Create an account</button>
                </p>
              </motion.div>
            )}

            {/* --- REGISTER VIEW --- */}
            {view === 'register' && (
              <motion.div key="register" variants={slideVariants} initial="hidden" animate="visible" exit="exit">
                <h3 className="text-2xl font-bold text-white mb-6">Join the Draw</h3>
                <form onSubmit={handleEmailRegister} className="space-y-4">
                  <div className="relative">
                    <User className="absolute left-3 top-3.5 text-slate-400" size={18} />
                    <input type="text" required onChange={(e) => setName(e.target.value)} placeholder="Full Name" className="w-full bg-slate-900/50 border border-slate-700 text-white rounded-lg py-3 pl-10 pr-4 focus:outline-none focus:ring-2 focus:ring-blue-500" />
                  </div>
                  <div className="relative">
                    <Mail className="absolute left-3 top-3.5 text-slate-400" size={18} />
                    <input type="email" required onChange={(e) => setEmail(e.target.value)} placeholder="Email Address" className="w-full bg-slate-900/50 border border-slate-700 text-white rounded-lg py-3 pl-10 pr-4 focus:outline-none focus:ring-2 focus:ring-blue-500" />
                  </div>
                  <div className="relative">
                    <Lock className="absolute left-3 top-3.5 text-slate-400" size={18} />
                    <input type="password" required onChange={(e) => setPassword(e.target.value)} placeholder="Create Password" className="w-full bg-slate-900/50 border border-slate-700 text-white rounded-lg py-3 pl-10 pr-4 focus:outline-none focus:ring-2 focus:ring-blue-500" />
                  </div>
                  
                  <button disabled={isLoading} type="submit" className="w-full bg-green-600 hover:bg-green-500 text-white font-bold py-3 rounded-lg flex justify-center items-center gap-2 transition-all shadow-lg shadow-green-900/20 disabled:opacity-50">
                    {isLoading ? <RefreshCw className="animate-spin" size={20} /> : 'Register'} <ArrowRight size={20} />
                  </button>
                </form>
                <p className="mt-8 text-center text-slate-400 text-sm">
                  Already have an account? <button onClick={() => setView('login')} className="text-blue-400 font-bold hover:underline">Log in</button>
                </p>
              </motion.div>
            )}

            {/* --- SECURE PHONE AUTH VIEW --- */}
            {view === 'phone' && (
              <motion.div key="phone" variants={slideVariants} initial="hidden" animate="visible" exit="exit">
                <h3 className="text-2xl font-bold text-white mb-6">Phone Verification</h3>
                {!showOtpInput ? (
                  <form onSubmit={handleSendOtp} className="space-y-4">
                    <div className="relative">
                      <Phone className="absolute left-3 top-3.5 text-slate-400" size={18} />
                      <input type="tel" required onChange={(e) => setPhoneNumber(e.target.value)} placeholder="Mobile Number (e.g. 9876543210)" className="w-full bg-slate-900/50 border border-slate-700 text-white rounded-lg py-3 pl-10 pr-4 focus:outline-none focus:ring-2 focus:ring-blue-500" />
                    </div>
                    <button disabled={isLoading} type="submit" className="w-full bg-blue-600 hover:bg-blue-500 text-white font-bold py-3 rounded-lg transition-all shadow-lg shadow-blue-900/20 disabled:opacity-50 flex justify-center items-center gap-2">
                      {isLoading ? <RefreshCw className="animate-spin" size={20} /> : 'Send Secure OTP'}
                    </button>
                  </form>
                ) : (
                  <form onSubmit={handleVerifyOtp} className="space-y-4">
                    <div className="relative">
                      <Lock className="absolute left-3 top-3.5 text-slate-400" size={18} />
                      <input type="text" required onChange={(e) => setOtp(e.target.value)} placeholder="Enter 6-digit OTP" maxLength={6} className="w-full bg-slate-900/50 border border-slate-700 text-white tracking-widest text-center font-bold rounded-lg py-3 pl-10 pr-4 focus:outline-none focus:ring-2 focus:ring-green-500" />
                    </div>
                    <button disabled={isLoading} type="submit" className="w-full bg-green-600 hover:bg-green-500 text-white font-bold py-3 rounded-lg transition-all shadow-lg shadow-green-900/20 disabled:opacity-50 flex justify-center items-center gap-2">
                      {isLoading ? <RefreshCw className="animate-spin" size={20} /> : 'Verify & Enter'}
                    </button>
                  </form>
                )}
                <p className="mt-8 text-center text-slate-400 text-sm">
                  <button onClick={() => { setView('login'); setShowOtpInput(false); }} className="text-blue-400 font-bold hover:underline">Cancel & Return</button>
                </p>
              </motion.div>
            )}

            {/* --- FORGOT PASSWORD VIEW --- */}
            {view === 'forgot' && (
              <motion.div key="forgot" variants={slideVariants} initial="hidden" animate="visible" exit="exit">
                <h3 className="text-2xl font-bold text-white mb-2">Reset Password</h3>
                <p className="text-slate-400 mb-6 text-sm">Enter your email to receive a reset link.</p>
                <form onSubmit={handleResetPassword} className="space-y-4">
                  <div className="relative">
                    <Mail className="absolute left-3 top-3.5 text-slate-400" size={18} />
                    <input type="email" required onChange={(e) => setEmail(e.target.value)} placeholder="Your Email Address" className="w-full bg-slate-900/50 border border-slate-700 text-white rounded-lg py-3 pl-10 pr-4 focus:outline-none focus:ring-2 focus:ring-blue-500" />
                  </div>
                  <button type="submit" className="w-full bg-orange-600 hover:bg-orange-500 text-white font-bold py-3 rounded-lg transition-all shadow-lg shadow-orange-900/20">
                    Send Reset Link
                  </button>
                </form>
                <p className="mt-8 text-center text-slate-400 text-sm">
                  <button onClick={() => setView('login')} className="text-blue-400 font-bold hover:underline">Back to Login</button>
                </p>
              </motion.div>
            )}

          </AnimatePresence>
        </div>
      </div>
    </div>
  );
};

export default LoginRegister;