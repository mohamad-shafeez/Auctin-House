// client/src/pages/Dashboard.jsx
import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Coins, Ticket, X, CheckCircle, Gavel, Grid, Heart, MessageCircle, Crown, Phone, User as UserIcon, Timer, Trash2, Share2, ShieldAlert } from 'lucide-react';
import { io } from 'socket.io-client'; 
import { Link } from 'react-router-dom'; 
import ChatBox from '../components/ChatBox';

const CountdownTimer = ({ endTime }) => {
  const [timeLeft, setTimeLeft] = useState('');
  const [isExpired, setIsExpired] = useState(false);

  useEffect(() => {
    if (!endTime) return;
    
    const timer = setInterval(() => {
      const now = new Date().getTime();
      const end = new Date(endTime).getTime();
      const distance = end - now;

      if (distance < 0) {
        clearInterval(timer);
        setTimeLeft('Auction Ended');
        setIsExpired(true);
      } else {
        const days = Math.floor(distance / (1000 * 60 * 60 * 24));
        const hours = Math.floor((distance % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
        const minutes = Math.floor((distance % (1000 * 60 * 60)) / (1000 * 60));
        const seconds = Math.floor((distance % (1000 * 60)) / 1000);
        
        let display = '';
        if (days > 0) display += `${days}d `;
        display += `${hours}h ${minutes}m ${seconds}s`;
        setTimeLeft(display);
      }
    }, 1000);

    return () => clearInterval(timer);
  }, [endTime]);

  if (!endTime) return null;

  return (
    <div className={`flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold border ${isExpired ? 'bg-red-500/20 text-red-400 border-red-500/30' : 'bg-orange-500/20 text-orange-400 border-orange-500/30 shadow-[0_0_10px_rgba(249,115,22,0.2)]'}`}>
      <Timer size={14} /> 
      {timeLeft}
    </div>
  );
};

// 🚨 FIXED: The useState must be INSIDE the Dashboard component below!

const Dashboard = ({ user }) => { 
  // --- STATE ---
  // 👇 MOVED IT HERE! 👇
  const [activeCategory, setActiveCategory] = useState('ALL');
  const [polls, setPolls] = useState([]);
  const [loading, setLoading] = useState(true);
  const [socketInstance, setSocketInstance] = useState(null);
  
  // Token Payment State
  const [selectedToken, setSelectedToken] = useState(null);
  const [selectedPoll, setSelectedPoll] = useState(null);
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [message, setMessage] = useState('');

  // Live Bid State
  const [isBidModalOpen, setIsBidModalOpen] = useState(false);
  const [bidAmount, setBidAmount] = useState('');

  // --- SOCIAL STATE ---
  const [commentTexts, setCommentTexts] = useState({}); 
  const [expandedComments, setExpandedComments] = useState({}); 

  // --- SOCIAL HANDLERS ---
  const handleLike = async (poll) => {
    const hasLiked = poll.likes.includes(user._id);
    setPolls(polls.map(p => {
      if (p._id === poll._id) {
        const newLikes = hasLiked 
          ? p.likes.filter(id => id !== user._id) 
          : [...p.likes, user._id]; 
        return { ...p, likes: newLikes };
      }
      return p;
    }));

    try {
      await fetch(`http://localhost:5000/api/polls/${poll._id}/like`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: user._id })
      });
    } catch (error) {
      console.error("Error liking poll:", error);
    }
  };

  const handlePostComment = async (pollId) => {
    const text = commentTexts[pollId];
    if (!text || text.trim() === '') return;

    try {
      const response = await fetch(`http://localhost:5000/api/polls/${pollId}/comment`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: user._id, text: text })
      });

      if (response.ok) {
        const data = await response.json();
        setPolls(polls.map(p => p._id === pollId ? { ...p, comments: data.comments } : p));
        setCommentTexts({ ...commentTexts, [pollId]: '' });
      }
    } catch (error) {
      console.error("Error posting comment:", error);
    }
  };

  const handleDeletePoll = async (pollId) => {
    if (!window.confirm("🚨 Are you sure you want to permanently delete this poll?")) return;

    try {
      const response = await fetch(`http://localhost:5000/api/polls/${pollId}`, {
        method: 'DELETE',
      });

      if (response.ok) {
        setPolls(polls.filter(p => p._id !== pollId));
        alert("✅ Poll deleted successfully.");
      } else {
        alert("❌ Failed to delete poll.");
      }
    } catch (error) {
      console.error("Error deleting poll:", error);
      alert("❌ Network error.");
    }
  };

  const toggleComments = (pollId) => {
    setExpandedComments(prev => ({ ...prev, [pollId]: !prev[pollId] }));
  };

  // --- FETCH POLLS ---
  const fetchPolls = async () => {
    try {
      const response = await fetch('http://localhost:5000/api/polls');
      const data = await response.json();
      setPolls(data);
      setLoading(false);
    } catch (error) {
      console.error("Error fetching polls:", error);
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPolls();
    const socket = io('http://localhost:5000');
    setSocketInstance(socket);

    socket.on('tokenPurchased', (data) => {
      setPolls((prevPolls) => prevPolls.map(poll => {
        if (poll._id === data.pollId) {
          const updatedTokens = poll.tokens.map(token => {
            if (token.tokenNumber === data.tokenNumber) {
              return { ...token, owner: data.owner }; 
            }
            return token;
          });
          return { ...poll, tokens: updatedTokens };
        }
        return poll;
      }));
    });

    socket.on('bidPlaced', (data) => {
      setPolls((prevPolls) => prevPolls.map(poll => {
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

    return () => {
      socket.disconnect();
    };
  }, []);
  socket.on('bidWithdrawn', (data) => {
      setPolls((prevPolls) => prevPolls.map(poll => {
        if (poll._id === data.pollId) {
          return { 
            ...poll, 
            currentBid: data.newCurrentBid, 
            bidHistory: data.newBidHistory 
          };
        }
        return poll;
      }));
    });

  // --- HANDLERS FOR TOKENS ---
  const handleTokenClick = (poll, token) => {
    if (token.owner) return; 
    setSelectedPoll(poll);
    setSelectedToken(token);
    setIsPaymentModalOpen(true);
    setMessage('');
  };

  const handlePayment = async () => {
    try {
      const response = await fetch('http://localhost:5000/api/polls/buy-token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pollId: selectedPoll._id,
          tokenNumber: selectedToken.tokenNumber,
          userId: user._id 
        })
      });

      const result = await response.json();
      if (response.ok) {
        setMessage(`🎉 Success! Token #${selectedToken.tokenNumber} is yours!`);
        setTimeout(() => setIsPaymentModalOpen(false), 2000);
      } else {
        setMessage(`❌ ${result.message}`);
      }
    } catch (error) {
      setMessage("❌ Error processing payment.");
    }
  };

  // --- HANDLERS FOR LIVE BIDDING ---
  const handleBidClick = (poll) => {
    setSelectedPoll(poll);
    setBidAmount(poll.currentBid + 100); 
    setIsBidModalOpen(true);
    setMessage('');
  };

  const handlePlaceBid = async () => {
    try {
      const response = await fetch('http://localhost:5000/api/polls/place-bid', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pollId: selectedPoll._id,
          userId: user._id,
          amount: Number(bidAmount)
        })
      });

      const result = await response.json();
      if (response.ok) {
        setMessage(`🎉 Bid Placed Successfully!`);
        setTimeout(() => setIsBidModalOpen(false), 1500);
      } else {
        setMessage(`❌ ${result.message}`);
      }
    } catch (error) {
      setMessage("❌ Error placing bid.");
    }
  };
  const handleWithdrawBid = async (pollId) => {
    if (!window.confirm("🚨 Are you sure you want to withdraw your leading bid?")) return;

    try {
      const response = await fetch('http://localhost:5000/api/polls/withdraw-bid', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pollId, userId: user._id })
      });

      const result = await response.json();
      if (response.ok) {
        alert("✅ Bid Withdrawn Successfully. You are no longer leading.");
      } else {
        alert(`❌ ${result.message}`);
      }
    } catch (error) {
      alert("❌ Error communicating with server.");
    }
  };

  if (loading) return <div className="min-h-screen bg-slate-900 flex justify-center items-center"><div className="w-12 h-12 border-4 border-blue-500 border-t-transparent rounded-full animate-spin"></div></div>;

  return (
    <div className="fixed inset-0 h-screen w-full overflow-y-auto bg-slate-900 text-white p-4 sm:p-6 pt-24 pb-24 custom-scrollbar z-0">
      
      {/* HEADER */}
      <div className="max-w-4xl mx-auto flex justify-between items-center bg-slate-800 p-4 rounded-2xl shadow-lg border border-slate-700 mb-8 mt-4">
        <div className="flex items-center gap-4">
          <img src={user?.avatar || "https://www.svgrepo.com/show/382106/male-avatar-boy-face-man-user-9.svg"} alt="avatar" className="w-12 h-12 rounded-full border-2 border-blue-500 object-cover" />
          <div>
            <h2 className="text-xl font-bold">{user?.name || "Lucky Player"}</h2>
            <p className="text-sm text-slate-400">Ready to win?</p>
          </div>
        </div>
        <div className="bg-slate-900 px-4 sm:px-6 py-3 rounded-xl flex items-center gap-2 sm:gap-3 border border-slate-700">
          <Coins className="text-yellow-400" size={24} />
          <span className="text-lg sm:text-xl font-bold text-yellow-400"><span className="hidden sm:inline">Wallet:</span> ₹{user?.balance || 0}</span>
        </div>
      </div>
      
      {/* --- ADMIN ONLY: GOD-MODE SHORTCUT --- */}
      {user?.role === 'admin' && (
        <div className="max-w-xl mx-auto mb-8">
          <Link 
            to="/admin/users" 
            className="w-full bg-gradient-to-r from-yellow-500 to-orange-500 hover:from-yellow-400 hover:to-orange-400 text-slate-900 font-black py-3 px-6 rounded-2xl shadow-lg shadow-orange-500/20 flex items-center justify-center gap-3 transition-transform active:scale-95 border-2 border-yellow-300/50"
          >
            <ShieldAlert size={24} />
            OPEN GOD-MODE DIRECTORY
          </Link>
        </div>
      )}

      {/* THE INFINITE FEED */}
      <div className="max-w-4xl mx-auto space-y-8">
        
        {/* CATEGORY TABS */}
        <div className="max-w-4xl mx-auto mb-8 bg-slate-800 p-2 rounded-2xl flex overflow-x-auto custom-scrollbar border border-slate-700">
          {['ALL', 'BID', 'DRAW', 'SOCIAL'].map((category) => (
            <button
              key={category}
              onClick={() => setActiveCategory(category)}
              className={`flex-1 min-w-[100px] py-3 px-4 rounded-xl font-bold text-sm transition-all ${
                activeCategory === category 
                ? 'bg-blue-600 text-white shadow-lg shadow-blue-900/50' 
                : 'text-slate-400 hover:bg-slate-700 hover:text-slate-200'
              }`}
            >
              {category === 'ALL' ? 'Everything' : category === 'BID' ? 'Timed Auctions' : category === 'DRAW' ? 'Token Grids' : 'Social Posts'}
            </button>
          ))}
        </div>

        {polls.length === 0 ? (
          <div className="text-center bg-slate-800 p-12 rounded-2xl border border-slate-700">
            <h2 className="text-2xl font-bold text-slate-300">The Feed is Empty</h2>
            <p className="text-slate-500 mt-2">Wait for the Admin to launch a new poll.</p>
          </div>
        ) : (
          polls
            .filter(poll => activeCategory === 'ALL' || poll.type === activeCategory)
            .map((poll) => (
              <div key={poll._id} className="bg-slate-800 rounded-2xl border border-slate-700 overflow-hidden shadow-2xl">
                
                {/* --- ADMIN ONLY: PRODUCT ID & REVENUE BANNER --- */}
                {user?.role === 'admin' && (
                  <div className="bg-yellow-500/10 border-b border-yellow-500/30 px-4 py-2 flex justify-between items-center text-xs font-mono text-yellow-500 font-bold">
                    <span>ID: {poll._id}</span>
                    <span>Rev: ₹{(poll.type === 'DRAW' ? poll.tokens.filter(t => t.owner).length * poll.pricePerToken : (poll.bidHistory?.length > 0 ? poll.currentBid : 0)).toLocaleString()}</span>
                  </div>
                )}

                <div className="p-4 sm:p-5 flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4 border-b border-slate-700 bg-slate-800/50">
                  <div className="flex items-center flex-wrap gap-4">
                    <h3 className="text-xl sm:text-2xl font-bold text-white tracking-wide">{poll.title}</h3>
                    {poll.endTime && <CountdownTimer endTime={poll.endTime} />}
                  </div>
                  
                  <div className="flex items-center gap-3">
                    <span className={`px-3 py-1 w-max rounded-full text-xs font-black tracking-widest uppercase flex items-center gap-1.5 ${
                      poll.type === 'BID' ? 'bg-purple-500/20 text-purple-400 border border-purple-500/30' : 
                      poll.type === 'DRAW' ? 'bg-blue-500/20 text-blue-400 border border-blue-500/30' : 
                      'bg-pink-500/20 text-pink-400 border border-pink-500/30'
                    }`}>
                      {poll.type === 'BID' ? <Gavel size={12}/> : poll.type === 'DRAW' ? <Grid size={12}/> : <Heart size={12}/>}
                      {poll.type}
                    </span>

                    {user?.role === 'admin' && (
                      <button 
                        onClick={() => handleDeletePoll(poll._id)}
                        className="bg-red-500/10 text-red-500 hover:bg-red-500 hover:text-white p-2 rounded-lg transition-all border border-red-500/30 shadow-lg active:scale-90"
                        title="Delete this Poll"
                      >
                        <Trash2 size={16} />
                      </button>
                    )}
                  </div>
                </div>

                <div className="relative aspect-[4/3] sm:aspect-[16/9] w-full bg-black">
                  <img src={poll.imageURL} alt={poll.title} className="w-full h-full object-cover opacity-90 hover:opacity-100 transition-opacity"/>
                </div>

                <div className="p-4 sm:p-6">
                  <div className="flex items-center gap-6 mb-6">
                    <button 
                      onClick={() => handleLike(poll)}
                      className={`flex items-center gap-2 font-bold transition-all transform active:scale-75 ${
                        poll.likes?.includes(user._id) ? 'text-pink-500' : 'text-slate-400 hover:text-pink-400'
                      }`}
                    >
                      <Heart size={24} className={poll.likes?.includes(user._id) ? 'fill-pink-500' : ''} /> 
                      {poll.likes?.length || 0}
                    </button>

                    <button 
                      onClick={() => toggleComments(poll._id)}
                      className="flex items-center gap-2 text-slate-400 hover:text-blue-400 transition-colors font-bold"
                    >
                      <MessageCircle size={24} /> 
                      {poll.comments?.length || 0}
                    </button>

                    <button 
                      onClick={() => {
                        navigator.clipboard.writeText(`http://localhost:5173/auction/${poll._id}`);
                        alert("🔗 Shareable Link Copied to Clipboard!");
                      }}
                      className="flex items-center gap-2 text-slate-400 hover:text-green-400 transition-colors font-bold"
                    >
                      <Share2 size={24} /> 
                      Share
                    </button>
                  </div>

                  <AnimatePresence>
                    {expandedComments[poll._id] && (
                      <motion.div 
                        initial={{ height: 0, opacity: 0 }} 
                        animate={{ height: 'auto', opacity: 1 }} 
                        exit={{ height: 0, opacity: 0 }}
                        className="overflow-hidden border-t border-slate-700/50 pt-4 mb-4"
                      >
                        <div className="space-y-3 mb-4 max-h-40 overflow-y-auto custom-scrollbar pr-2">
                          {(!poll.comments || poll.comments.length === 0) ? (
                            <p className="text-slate-500 text-sm italic">No comments yet. Start the conversation!</p>
                          ) : (
                            poll.comments.map((comment, idx) => (
                              <div key={idx} className="flex gap-3 bg-slate-800/50 p-2.5 rounded-lg border border-slate-700/50">
                                <img src={comment.user?.avatar || "https://www.svgrepo.com/show/382106/male-avatar-boy-face-man-user-9.svg"} alt="avatar" className="w-8 h-8 rounded-full object-cover border border-slate-600" />
                                <div>
                                  <p className="text-xs font-bold text-slate-300">{comment.user?.name || 'User'}</p>
                                  <p className="text-sm text-slate-400 leading-tight mt-0.5">{comment.text}</p>
                                </div>
                              </div>
                            ))
                          )}
                        </div>

                        <div className="flex gap-2">
                          <input 
                            type="text" 
                            placeholder="Add a comment..." 
                            value={commentTexts[poll._id] || ''}
                            onChange={(e) => setCommentTexts({ ...commentTexts, [poll._id]: e.target.value })}
                            onKeyDown={(e) => e.key === 'Enter' && handlePostComment(poll._id)}
                            className="flex-1 bg-slate-900 border border-slate-600 text-white text-sm rounded-lg py-2 px-3 focus:ring-1 focus:ring-blue-500 outline-none transition-all"
                          />
                          <button 
                            onClick={() => handlePostComment(poll._id)}
                            className="bg-blue-600 hover:bg-blue-500 text-white text-sm font-bold py-2 px-4 rounded-lg transition-colors"
                          >
                            Post
                          </button>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {poll.type === 'BID' && (
                    <div className="border-t border-slate-700 pt-4">
                      <div className="flex justify-between items-end mb-6">
                        <div>
                          <p className="text-slate-400 text-sm font-bold uppercase tracking-wider mb-1">Current Highest Bid</p>
                          <p className="text-4xl font-black text-transparent bg-clip-text bg-gradient-to-r from-green-400 to-emerald-600">
                            ₹{poll.currentBid.toLocaleString()}
                          </p>
                        </div>
                        
                        <button 
                          onClick={() => handleBidClick(poll)} 
                          disabled={poll.endTime ? new Date(poll.endTime) < new Date() : false}
                          className={`font-bold py-3 px-6 rounded-xl shadow-lg transition-transform active:scale-95 flex items-center gap-2 ${
                            poll.endTime && new Date(poll.endTime) < new Date() 
                            ? 'bg-slate-800 text-slate-500 cursor-not-allowed border border-slate-700 shadow-none' 
                            : 'bg-purple-600 hover:bg-purple-500 text-white shadow-purple-900/50'
                          }`}
                        >
                          <Gavel size={18} /> 
                          {(poll.endTime && new Date(poll.endTime) < new Date()) ? 'Auction Closed' : 'Place Bid'}
                        </button>
                      </div>
<div className="flex gap-2">
                        {/* If current user is the top bidder, show WITHDRAW button */}
                        {poll.bidHistory?.length > 0 && poll.bidHistory[0].user?._id === user._id && (
                          <button 
                            onClick={() => handleWithdrawBid(poll._id)}
                            className="bg-slate-800 text-red-500 hover:bg-red-500 hover:text-white font-bold py-3 px-4 rounded-xl shadow-lg transition-all active:scale-95 flex items-center gap-2 border border-red-500/30"
                          >
                            <X size={18} /> Withdraw
                          </button>
                        )}

                        <button 
                          onClick={() => handleBidClick(poll)} 
                          disabled={poll.endTime ? new Date(poll.endTime) < new Date() : false}
                          className={`font-bold py-3 px-6 rounded-xl shadow-lg transition-transform active:scale-95 flex items-center gap-2 ${
                            poll.endTime && new Date(poll.endTime) < new Date() 
                            ? 'bg-slate-800 text-slate-500 cursor-not-allowed border border-slate-700 shadow-none' 
                            : 'bg-purple-600 hover:bg-purple-500 text-white shadow-purple-900/50'
                          }`}
                        >
                          <Gavel size={18} /> 
                          {(poll.endTime && new Date(poll.endTime) < new Date()) ? 'Auction Closed' : 'Place Bid'}
                        </button>
                      </div>
                      <div className="bg-slate-900 rounded-xl p-4 border border-slate-700 max-h-64 overflow-y-auto custom-scrollbar">
                        <h4 className="text-slate-300 font-bold mb-3 flex items-center gap-2"><Crown size={18} className="text-yellow-500" /> Live Bid History</h4>
                        {(!poll.bidHistory || poll.bidHistory.length === 0) ? (
                          <p className="text-slate-500 text-center py-4 text-sm font-medium">No bids yet. Be the first!</p>
                        ) : (
                          <div className="space-y-3">
                            {poll.bidHistory.map((bid, index) => {
                              const isLeader = index === 0;
                              return (
                                <div key={bid._id || index} className={`flex items-center justify-between p-3 rounded-lg border ${isLeader ? 'bg-yellow-500/10 border-yellow-500/50 shadow-[0_0_15px_rgba(234,179,8,0.1)]' : 'bg-slate-800 border-slate-700'}`}>
                                  <div className="flex items-center gap-3">
                                    <img src={bid.user?.avatar || "https://www.svgrepo.com/show/382106/male-avatar-boy-face-man-user-9.svg"} alt="avatar" className={`w-10 h-10 rounded-full object-cover border-2 ${isLeader ? 'border-yellow-400' : 'border-slate-600'}`}/>
                                    <div>
                                      <p className={`font-bold text-sm flex items-center gap-1 ${isLeader ? 'text-yellow-400' : 'text-slate-200'}`}>
                                        {bid.user?.name || 'Unknown User'} {isLeader && <Crown size={14} />}
                                      </p>
                                      {user?.role === 'admin' && bid.user?.phoneNumber && (
                                        <p className="text-xs text-orange-400 flex items-center gap-1 mt-0.5"><Phone size={10} /> {bid.user.phoneNumber}</p>
                                      )}
                                    </div>
                                  </div>
                                  <div className={`font-black text-lg ${isLeader ? 'text-green-400' : 'text-slate-400'}`}>₹{bid.amount.toLocaleString()}</div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {poll.type === 'DRAW' && (
                    <div className="border-t border-slate-700 pt-4">
                      <div className="flex justify-between items-end mb-6">
                        <div>
                          <p className="text-slate-400 text-sm font-bold mb-1">Price Per Token</p>
                          <p className="text-2xl font-black text-green-400">₹{poll.pricePerToken}</p>
                        </div>
                        <p className="text-slate-400 flex items-center gap-2"><Ticket size={18}/> Select a number</p>
                      </div>

                      <div className="grid grid-cols-5 md:grid-cols-10 gap-2 sm:gap-3">
                        {poll.tokens.map((token) => {
                          const isAvailable = !token.owner;
                          return (
                            <motion.button
                              key={token.tokenNumber}
                              whileHover={isAvailable ? { scale: 1.1, zIndex: 10 } : {}}
                              whileTap={isAvailable ? { scale: 0.95 } : {}}
                              onClick={() => handleTokenClick(poll, token)}
                              disabled={!isAvailable}
                              className={`relative aspect-square rounded-xl flex flex-col items-center justify-center text-lg font-bold transition-all shadow-md
                                ${isAvailable 
                                  ? 'bg-gradient-to-br from-blue-600 to-blue-800 hover:from-blue-500 hover:to-blue-700 cursor-pointer text-white border border-blue-400/30 shadow-blue-900/50' 
                                  : 'bg-slate-800 border border-slate-700 text-slate-500 cursor-not-allowed'}
                              `}
                            >
                              {!isAvailable && token.owner?.avatar && (
                                <img 
                                  src={token.owner.avatar} 
                                  alt={token.owner.name} 
                                  className="absolute inset-0 w-full h-full object-cover rounded-xl opacity-40 mix-blend-overlay"
                                />
                              )}
                              <span className={`z-10 ${!isAvailable ? 'opacity-50' : ''}`}>{token.tokenNumber}</span>
                            </motion.button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                </div>
              </div>
            ))
        )}
      </div>

      {/* --- PAYMENT MODAL --- */}
      <AnimatePresence>
        {isPaymentModalOpen && (
          <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4">
            <motion.div initial={{ scale: 0.8, opacity: 0, y: 50 }} animate={{ scale: 1, opacity: 1, y: 0 }} exit={{ scale: 0.8, opacity: 0, y: 50 }} className="bg-slate-800 p-8 rounded-3xl w-full max-w-md border border-slate-700 shadow-2xl relative overflow-hidden">
              <div className="absolute -top-20 -right-20 w-40 h-40 bg-blue-600/20 rounded-full blur-3xl"></div>
              <button onClick={() => setIsPaymentModalOpen(false)} className="absolute top-4 right-4 text-slate-400 hover:text-white transition"><X size={24} /></button>

              <div className="text-center z-10 relative">
                <div className="w-20 h-20 bg-blue-900/50 text-blue-400 rounded-full flex items-center justify-center mx-auto mb-4 border-4 border-blue-500 shadow-[0_0_15px_rgba(59,130,246,0.5)]">
                  <span className="text-3xl font-black">{selectedToken?.tokenNumber}</span>
                </div>
                
                <h3 className="text-2xl font-bold text-white mb-2">Secure Token #{selectedToken?.tokenNumber}</h3>
                <p className="text-slate-400 mb-8">Pay now to lock in your lucky number for {selectedPoll?.title}!</p>

                <div className="bg-slate-900 rounded-xl p-4 mb-6 flex justify-between items-center border border-slate-700">
                  <span className="text-slate-400">Total Amount</span>
                  <span className="text-2xl font-bold text-yellow-400 flex items-center gap-1"><Coins size={20}/> {selectedPoll?.pricePerToken}</span>
                </div>

                {message ? (
                  <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className={`p-4 rounded-xl font-bold ${message.includes('❌') ? 'bg-red-500/20 text-red-400' : 'bg-green-500/20 text-green-400 flex items-center justify-center gap-2'}`}>
                    {message.includes('🎉') && <CheckCircle size={20} />} {message}
                  </motion.div>
                ) : (
                  <button onClick={handlePayment} className="w-full bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-400 hover:to-emerald-500 text-white font-bold py-4 rounded-xl shadow-lg transition-all transform hover:scale-[1.02] active:scale-[0.98]">
                    Pay & Confirm Selection
                  </button>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* --- BID PLACEMENT MODAL --- */}
      <AnimatePresence>
        {isBidModalOpen && (
          <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4">
            <motion.div initial={{ scale: 0.8, opacity: 0, y: 50 }} animate={{ scale: 1, opacity: 1, y: 0 }} exit={{ scale: 0.8, opacity: 0, y: 50 }} className="bg-slate-800 p-8 rounded-3xl w-full max-w-md border border-slate-700 shadow-2xl relative overflow-hidden">
              <div className="absolute -top-20 -right-20 w-40 h-40 bg-purple-600/20 rounded-full blur-3xl"></div>
              <button onClick={() => setIsBidModalOpen(false)} className="absolute top-4 right-4 text-slate-400 hover:text-white transition"><X size={24} /></button>

              <div className="text-center z-10 relative">
                <div className="w-20 h-20 bg-purple-900/50 text-purple-400 rounded-full flex items-center justify-center mx-auto mb-4 border-4 border-purple-500 shadow-[0_0_15px_rgba(168,85,247,0.5)]">
                  <Gavel size={40} />
                </div>
                
                <h3 className="text-2xl font-bold text-white mb-2">Place Your Bid</h3>
                <p className="text-slate-400 mb-6">Current Highest Bid: <span className="font-bold text-green-400">₹{selectedPoll?.currentBid}</span></p>

                <div className="mb-6">
                  <label className="block text-slate-400 text-sm font-bold mb-2 text-left">Your Bid Amount (₹)</label>
                  <input 
                    type="number" 
                    value={bidAmount}
                    onChange={(e) => setBidAmount(e.target.value)}
                    min={selectedPoll?.currentBid + 1}
                    className="w-full bg-slate-900 border border-slate-600 text-white rounded-xl py-4 px-4 text-2xl font-black text-center focus:ring-2 focus:ring-purple-500 outline-none" 
                  />
                </div>

                {message ? (
                  <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className={`p-4 rounded-xl font-bold ${message.includes('❌') ? 'bg-red-500/20 text-red-400' : 'bg-green-500/20 text-green-400 flex items-center justify-center gap-2'}`}>
                    {message.includes('🎉') && <CheckCircle size={20} />} {message}
                  </motion.div>
                ) : (
                  <button onClick={handlePlaceBid} className="w-full bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-bold py-4 rounded-xl shadow-lg transition-all transform hover:scale-[1.02] active:scale-[0.98]">
                    Confirm Bid
                  </button>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* CHATBOX */}
      {socketInstance && <ChatBox socket={socketInstance} user={user} />}
    </div>
  );
};

export default Dashboard;