import { createSocket } from '../lib/socket';
import { apiFetch } from '../lib/api';
// client/src/pages/LiveBidding.jsx
import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Gavel, Users, Zap, AlertCircle, Crown, Radio, Activity } from 'lucide-react';

const LiveBidding = ({ user }) => {
  const [livePolls, setLivePolls] = useState([]);
  const [activePollIndex, setActivePollIndex] = useState(0);
  const [socketInstance, setSocketInstance] = useState(null);
  const [loading, setLoading] = useState(true);
  const [customBid, setCustomBid] = useState('');
  const [message, setMessage] = useState('');

  // --- 1. FETCH ONLY "LIVE_BID" ITEMS ---
  const fetchLivePolls = async () => {
    try {
      const response = await apiFetch('/polls');
      const data = await response.json();
      // Filter out only the Live Room items
      const liveItems = data.filter(poll => poll.type === 'LIVE_BID');
      setLivePolls(liveItems);
      setLoading(false);
    } catch (error) {
      console.error("Error fetching live polls:", error);
      setLoading(false);
    }
  };

  // --- 2. SOCKET CONNECTIONS ---
  useEffect(() => {
    fetchLivePolls();
    const socket = createSocket();
    setSocketInstance(socket);

    socket.on('bidPlaced', (data) => {
      setLivePolls((prevPolls) => prevPolls.map(poll => {
        if (poll._id === data.pollId) {
          return { 
            ...poll, 
            currentBid: data.amount, 
            bidHistory: [data.newBid, ...poll.bidHistory] 
          };
        }
        return poll;
      }));
    });

    return () => socket.disconnect();
  }, []);

  // --- 3. QUICK BID LOGIC ---
  const handlePlaceBid = async (amountToAdd = 0, isCustom = false) => {
    const activePoll = livePolls[activePollIndex];
    if (!activePoll) return;

    const bidValue = isCustom ? Number(customBid) : activePoll.currentBid + amountToAdd;
    
    if (bidValue <= activePoll.currentBid) {
      setMessage('âŒ Bid must be higher than current bid!');
      setTimeout(() => setMessage(''), 3000);
      return;
    }

    try {
      const response = await apiFetch('/polls/place-bid', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pollId: activePoll._id,
          userId: user._id,
          amount: bidValue
        })
      });

      if (response.ok) {
        setCustomBid('');
        setMessage('ðŸŽ‰ Bid placed!');
        setTimeout(() => setMessage(''), 2000);
      } else {
        const result = await response.json();
        setMessage(`âŒ ${result.message}`);
        setTimeout(() => setMessage(''), 3000);
      }
    } catch (error) {
      setMessage("âŒ Error placing bid.");
    }
  };

  if (loading) return <div className="min-h-screen bg-slate-950 flex justify-center items-center"><Activity size={48} className="text-red-500 animate-pulse" /></div>;

  // --- UI: THE WAITING ROOM ---
  if (livePolls.length === 0) {
    return (
      <div className="min-h-screen bg-slate-950 pt-24 pb-20 flex flex-col items-center justify-center text-center p-6 relative overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(239,68,68,0.1)_0,transparent_50%)] animate-pulse"></div>
        <Radio size={80} className="text-red-500 mb-6 animate-bounce" />
        <h1 className="text-4xl font-black text-white mb-4 tracking-widest uppercase">The Room is Closed</h1>
        <p className="text-slate-400 max-w-md text-lg">Wait for the Admin to launch a Live Event. When the signal hits, the auction will appear here instantly.</p>
        
        {user?.role === 'admin' && (
          <div className="mt-12 bg-slate-900 border border-slate-700 p-6 rounded-2xl">
            <p className="text-yellow-500 font-bold mb-2">Admin Notice</p>
            <p className="text-slate-400 text-sm">Go to your Admin Panel and create a new item, but select the <strong className="text-red-400">Live Panel</strong> type instead of Timed Auction.</p>
          </div>
        )}
      </div>
    );
  }

  const activePoll = livePolls[activePollIndex];

  // --- UI: THE ACTIVE WAR ROOM ---
  return (
    <div className="min-h-screen bg-slate-950 pt-20 pb-20 px-4 flex flex-col items-center">
      
      {/* Top Banner */}
      <div className="w-full max-w-5xl bg-red-600 text-white font-black text-center py-2 rounded-b-2xl shadow-[0_0_20px_rgba(220,38,38,0.4)] flex justify-center items-center gap-2 tracking-widest uppercase animate-pulse mb-6">
        <Zap size={20} /> LIVE AUCTION IN PROGRESS <Zap size={20} />
      </div>

      <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* LEFT/TOP: Product Info & Image */}
        <div className="col-span-1 lg:col-span-2 space-y-6">
          <div className="bg-slate-900 rounded-3xl border border-slate-800 overflow-hidden shadow-2xl">
            <div className="relative aspect-video bg-black flex items-center justify-center">
              <img src={activePoll.imageURL} alt={activePoll.title} className="w-full h-full object-cover opacity-90" />
              <div className="absolute top-4 left-4 bg-black/60 backdrop-blur-md px-4 py-2 rounded-full border border-slate-700 flex items-center gap-2">
                <span className="w-3 h-3 rounded-full bg-red-500 animate-ping"></span>
                <span className="text-white font-bold text-sm tracking-wider">LIVE</span>
              </div>
            </div>
            <div className="p-6">
              <h1 className="text-3xl font-black text-white mb-2">{activePoll.title}</h1>
              {user?.role === 'admin' && <p className="text-yellow-500 font-mono text-sm">ID: {activePoll._id}</p>}
            </div>
          </div>
        </div>

        {/* RIGHT/BOTTOM: Bidding Console */}
        <div className="col-span-1 bg-slate-900 rounded-3xl border border-slate-800 shadow-2xl flex flex-col h-[600px] overflow-hidden">
          
          {/* Price Header */}
          <div className="bg-slate-950 p-6 border-b border-slate-800 text-center relative overflow-hidden">
            <div className="absolute inset-0 bg-gradient-to-b from-green-500/10 to-transparent"></div>
            <p className="text-slate-400 font-bold uppercase tracking-widest text-xs mb-2">Current Leader</p>
            <motion.p 
              key={activePoll.currentBid}
              initial={{ scale: 1.5, color: '#fff' }}
              animate={{ scale: 1, color: '#4ade80' }}
              className="text-5xl font-black text-green-400 tracking-tighter"
            >
              â‚¹{activePoll.currentBid.toLocaleString()}
            </motion.p>
          </div>

          {/* Leaderboard Scroll */}
          <div className="flex-1 overflow-y-auto custom-scrollbar p-4 space-y-3 bg-slate-900/50">
            {(!activePoll.bidHistory || activePoll.bidHistory.length === 0) ? (
              <div className="h-full flex flex-col items-center justify-center text-slate-500">
                <Gavel size={48} className="mb-4 opacity-20" />
                <p>Waiting for first bid...</p>
              </div>
            ) : (
              activePoll.bidHistory.map((bid, idx) => (
                <motion.div 
                  initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }}
                  key={idx} 
                  className={`flex justify-between items-center p-3 rounded-xl border ${idx === 0 ? 'bg-yellow-500/10 border-yellow-500/30 shadow-[0_0_15px_rgba(234,179,8,0.1)]' : 'bg-slate-800 border-slate-700'}`}
                >
                  <div className="flex items-center gap-3">
                    <img src={bid.user?.avatar} alt="avatar" className={`w-8 h-8 rounded-full ${idx === 0 ? 'border-2 border-yellow-400' : ''}`} />
                    <span className={`font-bold text-sm ${idx === 0 ? 'text-yellow-400' : 'text-slate-300'}`}>
                      {bid.user?.name} {idx === 0 && <Crown size={12} className="inline ml-1 mb-1"/>}
                    </span>
                  </div>
                  <span className={`font-black ${idx === 0 ? 'text-green-400' : 'text-slate-400'}`}>â‚¹{bid.amount}</span>
                </motion.div>
              ))
            )}
          </div>

          {/* Quick Bid Controls */}
          <div className="p-4 border-t border-slate-800 bg-slate-950">
            {message && <p className={`text-center text-sm font-bold mb-3 ${message.includes('ðŸŽ‰') ? 'text-green-400' : 'text-red-400'}`}>{message}</p>}
            
            <div className="grid grid-cols-3 gap-2 mb-3">
              <button onClick={() => handlePlaceBid(100)} className="bg-slate-800 hover:bg-slate-700 text-white font-bold py-3 rounded-xl border border-slate-700 transition active:scale-95">+â‚¹100</button>
              <button onClick={() => handlePlaceBid(500)} className="bg-slate-800 hover:bg-slate-700 text-white font-bold py-3 rounded-xl border border-slate-700 transition active:scale-95">+â‚¹500</button>
              <button onClick={() => handlePlaceBid(1000)} className="bg-slate-800 hover:bg-slate-700 text-white font-bold py-3 rounded-xl border border-slate-700 transition active:scale-95">+â‚¹1k</button>
            </div>
            
            <div className="flex gap-2">
              <input 
                type="number" 
                placeholder="Custom Amount" 
                value={customBid}
                onChange={(e) => setCustomBid(e.target.value)}
                className="flex-1 bg-slate-900 border border-slate-700 text-white rounded-xl px-4 focus:ring-1 focus:ring-red-500 outline-none"
              />
              <button 
                onClick={() => handlePlaceBid(0, true)} 
                disabled={!customBid}
                className="bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white font-black px-6 py-3 rounded-xl transition active:scale-95 flex items-center gap-2 shadow-[0_0_15px_rgba(220,38,38,0.3)]"
              >
                <Gavel size={18} /> BID
              </button>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
};

export default LiveBidding;