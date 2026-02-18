// client/src/pages/AuctionPage.jsx
import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Gavel, ArrowLeft, Trophy, Crown, Timer, Trash2, Phone } from 'lucide-react';
import { io } from 'socket.io-client';

const AuctionPage = ({ user }) => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [poll, setPoll] = useState(null);
  const [timeLeft, setTimeLeft] = useState('');
  const [isExpired, setIsExpired] = useState(false);
  const [bidAmount, setBidAmount] = useState('');
  const [socketInstance, setSocketInstance] = useState(null);

  // Fetch the Single Auction
  useEffect(() => {
    fetch(`http://localhost:5000/api/polls/${id}`)
      .then(res => res.json())
      .then(data => {
        setPoll(data);
        setBidAmount(data.currentBid + 100);
      })
      .catch(() => navigate('/')); // Send back to home if link is broken
  }, [id, navigate]);

  // Giant Countdown Timer Logic
  useEffect(() => {
    if (!poll?.endTime) return;
    
    const timer = setInterval(() => {
      const distance = new Date(poll.endTime).getTime() - new Date().getTime();

      if (distance < 0) {
        clearInterval(timer);
        setTimeLeft('AUCTION CLOSED');
        setIsExpired(true);
      } else {
        const d = Math.floor(distance / (1000 * 60 * 60 * 24));
        const h = Math.floor((distance % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
        const m = Math.floor((distance % (1000 * 60 * 60)) / (1000 * 60));
        const s = Math.floor((distance % (1000 * 60)) / 1000);
        setTimeLeft(`${d}d ${h}h ${m}m ${s}s`);
      }
    }, 1000);

    return () => clearInterval(timer);
  }, [poll]);

  // Live Socket Connection
  useEffect(() => {
    const socket = io('http://localhost:5000');
    setSocketInstance(socket);

    socket.on('bidPlaced', (data) => {
      if (data.pollId === id) {
        setPoll(prev => ({
          ...prev,
          currentBid: data.amount,
          bidHistory: [data.newBid, ...(prev.bidHistory || [])]
        }));
        setBidAmount(data.amount + 100);
      }
    });

    return () => socket.disconnect();
  }, [id]);

  const handlePlaceBid = async () => {
    if (isExpired) return alert("Auction is closed!");
    
    try {
      const res = await fetch('http://localhost:5000/api/polls/place-bid', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pollId: id, userId: user._id, amount: Number(bidAmount) })
      });
      if (!res.ok) {
        const data = await res.json();
        alert(`❌ ${data.message}`);
      }
    } catch (error) {
      alert("Error connecting to server.");
    }
  };

  const handleDelete = async () => {
    if (!window.confirm("🚨 Delete this shared auction permanently?")) return;
    await fetch(`http://localhost:5000/api/polls/${id}`, { method: 'DELETE' });
    navigate('/');
  };

  if (!poll) return <div className="min-h-screen bg-slate-900 flex justify-center items-center"><div className="animate-spin w-12 h-12 border-4 border-purple-500 border-t-transparent rounded-full"></div></div>;

  return (
    <div className="min-h-screen bg-slate-900 text-white p-4 sm:p-6 pt-24 pb-24">
      <div className="max-w-4xl mx-auto">
        
        {/* Navigation & Admin Controls */}
        <div className="flex justify-between items-center mb-6">
          <button onClick={() => navigate('/')} className="flex items-center gap-2 text-slate-400 hover:text-white font-bold transition-colors">
            <ArrowLeft size={20} /> Back to Feed
          </button>
          
          {user?.role === 'admin' && (
            <button onClick={handleDelete} className="bg-red-500/10 text-red-500 hover:bg-red-500 hover:text-white p-2 px-4 rounded-lg font-bold transition-all border border-red-500/30 flex items-center gap-2">
              <Trash2 size={18} /> Delete Auction
            </button>
          )}
        </div>

        <div className="bg-slate-800 rounded-3xl border border-slate-700 overflow-hidden shadow-2xl">
          {/* Header */}
          <div className="p-6 text-center border-b border-slate-700 bg-slate-800/80">
            <h1 className="text-3xl sm:text-4xl font-black tracking-wide mb-4">{poll.title}</h1>
            
            {/* GIANT COUNTDOWN TIMER */}
            <div className={`inline-flex items-center gap-3 px-6 py-3 rounded-2xl text-xl sm:text-2xl font-black border-2 shadow-lg ${
              isExpired ? 'bg-red-500/20 text-red-400 border-red-500/50 shadow-red-500/20' : 'bg-orange-500/20 text-orange-400 border-orange-500/50 shadow-orange-500/20'
            }`}>
              <Timer size={28} /> {timeLeft || 'Calculating...'}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2">
            {/* Left: Image */}
            <div className="relative aspect-square md:aspect-auto bg-black border-r border-slate-700">
              <img src={poll.imageURL} alt={poll.title} className="absolute inset-0 w-full h-full object-cover" />
            </div>

            {/* Right: Bidding Terminal */}
            <div className="p-6 flex flex-col justify-between">
              <div>
                <p className="text-slate-400 font-bold uppercase tracking-wider mb-2">Current Highest Bid</p>
                <p className="text-5xl font-black text-transparent bg-clip-text bg-gradient-to-r from-green-400 to-emerald-600 mb-8">
                  ₹{poll.currentBid.toLocaleString()}
                </p>

                {/* Live Leaderboard */}
                <div className="bg-slate-900 rounded-xl p-4 border border-slate-700 h-64 overflow-y-auto custom-scrollbar mb-6">
                  <h4 className="text-slate-300 font-bold mb-3 flex items-center gap-2"><Trophy size={18} className="text-yellow-500" /> Live Ledger</h4>
                  {poll.bidHistory?.length === 0 ? (
                    <p className="text-slate-500 text-center py-4 text-sm font-medium">No bids yet. Start the war!</p>
                  ) : (
                    <div className="space-y-3">
                      {poll.bidHistory.map((bid, index) => {
                        const isLeader = index === 0;
                        return (
                          <div key={index} className={`flex items-center justify-between p-3 rounded-lg border ${isLeader ? 'bg-yellow-500/10 border-yellow-500/50' : 'bg-slate-800 border-slate-700'}`}>
                            <div className="flex items-center gap-3">
                              <img src={bid.user?.avatar || "https://www.svgrepo.com/show/382106/male-avatar-boy-face-man-user-9.svg"} alt="avatar" className="w-8 h-8 rounded-full border border-slate-600"/>
                              <div>
                                <p className={`font-bold text-sm flex items-center gap-1 ${isLeader ? 'text-yellow-400' : 'text-slate-200'}`}>
                                  {bid.user?.name || 'Unknown'} {isLeader && <Crown size={14} />}
                                </p>
                                {user?.role === 'admin' && bid.user?.phoneNumber && <p className="text-[10px] text-orange-400 flex items-center gap-1 mt-0.5"><Phone size={10} /> {bid.user.phoneNumber}</p>}
                              </div>
                            </div>
                            <div className={`font-black ${isLeader ? 'text-green-400' : 'text-slate-400'}`}>₹{bid.amount}</div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              {/* Bidding Controls */}
              <div className="flex gap-3">
                <input 
                  type="number" 
                  value={bidAmount}
                  onChange={(e) => setBidAmount(e.target.value)}
                  disabled={isExpired}
                  className="w-1/3 bg-slate-900 border border-slate-600 text-white rounded-xl py-4 px-4 text-xl font-black text-center focus:ring-2 focus:ring-purple-500 outline-none disabled:opacity-50" 
                />
                <button 
                  onClick={handlePlaceBid} 
                  disabled={isExpired}
                  className="flex-1 bg-purple-600 hover:bg-purple-500 disabled:bg-slate-800 disabled:text-slate-500 text-white font-black py-4 rounded-xl shadow-lg transition-transform active:scale-95 flex items-center justify-center gap-2"
                >
                  <Gavel size={20} /> {isExpired ? 'AUCTION CLOSED' : 'PLACE BID'}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AuctionPage;