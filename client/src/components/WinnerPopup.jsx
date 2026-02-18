// client/src/components/WinnerPopup.jsx
import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { PlayCircle, X } from 'lucide-react';

const WinnerPopup = ({ socket, user }) => {
  const [winnerData, setWinnerData] = useState(null);

  useEffect(() => {
    if (!socket) return;

    socket.on('winnerDeclared', (data) => {
      console.log("WINNER ANNOUNCED:", data);
      setWinnerData(data);
    });

    return () => socket.off('winnerDeclared');
  }, [socket]);

  if (!winnerData) return null;

  // Check if the current user is the actual winner!
  const isWinner = user?._id === winnerData.winnerId;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
        
        {isWinner ? (
          // --- THE WINNER'S MIND-BLOWING VIEW ---
          <motion.div 
            initial={{ scale: 0, rotate: -180 }}
            animate={{ scale: 1, rotate: 0 }}
            transition={{ type: "spring", damping: 15, stiffness: 100 }}
            className="bg-gradient-to-br from-yellow-400 via-orange-500 to-red-500 p-1 rounded-3xl shadow-[0_0_100px_rgba(234,179,8,0.8)] max-w-lg w-full relative overflow-hidden text-center"
          >
            <div className="bg-slate-900 p-10 rounded-[22px] relative z-10">
              
              {/* Confetti / Explosion FX placeholder */}
              <motion.div 
                animate={{ y: [0, -20, 0] }} 
                transition={{ repeat: Infinity, duration: 2 }}
                className="text-8xl mb-6"
              >
                🐔
              </motion.div>
              
              <h1 className="text-5xl font-black text-transparent bg-clip-text bg-gradient-to-r from-yellow-300 to-yellow-600 mb-2 uppercase tracking-widest">
                YOU WON!
              </h1>
              <p className="text-xl text-white mb-6">Your Token <span className="text-yellow-400 font-bold">#{winnerData.winningTokenNumber}</span> was the lucky number!</p>
              
              <a 
                href={winnerData.videoUrl} 
                target="_blank" 
                rel="noreferrer"
                className="inline-flex items-center gap-2 bg-white text-orange-600 font-bold py-3 px-8 rounded-full hover:bg-yellow-100 transition-colors shadow-lg"
              >
                <PlayCircle size={24} /> Watch The Draw Video
              </a>
              
              <button onClick={() => setWinnerData(null)} className="absolute top-4 right-4 text-slate-400 hover:text-white"><X size={24} /></button>
            </div>
          </motion.div>
        ) : (
          // --- EVERYONE ELSE'S VIEW ---
          <motion.div 
            initial={{ y: 100, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            className="bg-slate-800 p-8 rounded-2xl border border-slate-700 max-w-md w-full text-center shadow-2xl"
          >
            <h2 className="text-2xl font-bold text-white mb-2">The Draw is Over!</h2>
            <div className="my-6">
              <img src={winnerData.winnerAvatar || "https://www.svgrepo.com/show/401140/chicken.svg"} alt="Winner" className="w-24 h-24 rounded-full mx-auto border-4 border-yellow-500 shadow-[0_0_20px_rgba(234,179,8,0.5)]" />
              <p className="text-xl text-yellow-400 font-bold mt-4">{winnerData.winnerName} won with Token #{winnerData.winningTokenNumber}</p>
            </div>
            
            <a 
              href={winnerData.videoUrl} 
              target="_blank" 
              rel="noreferrer"
              className="w-full flex justify-center items-center gap-2 bg-blue-600 hover:bg-blue-500 text-white font-bold py-3 rounded-xl transition-colors"
            >
              <PlayCircle size={20} /> Watch The Proof Video
            </a>
            
            <button onClick={() => setWinnerData(null)} className="mt-4 text-slate-400 hover:text-white underline text-sm">Close</button>
          </motion.div>
        )}

      </div>
    </AnimatePresence>
  );
};

export default WinnerPopup;