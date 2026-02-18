// client/src/pages/AdminUsers.jsx
import React, { useState, useEffect } from 'react';
import { io } from 'socket.io-client';
import ChatBox from '../components/ChatBox';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Search, MessageSquare, Trophy, Activity, MapPin, 
  Phone, Clock, Ban, Trash2, ChevronDown, ChevronUp, ShieldAlert, Gavel, Ticket
} from 'lucide-react';

const AdminUsers = ({ user }) => {
  const [users, setUsers] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [expandedUserId, setExpandedUserId] = useState(null); 
  const [socketInstance, setSocketInstance] = useState(null);
  
  // --- NEW: Live Activity State ---
  const [activities, setActivities] = useState([]);

  useEffect(() => {
    const socket = io('http://localhost:5000');
    setSocketInstance(socket);

    // --- NEW: Listen for Live Platform Activity ---
    socket.on('bidPlaced', (data) => {
      setActivities(prev => [{
        id: Date.now().toString() + Math.random(),
        type: 'BID',
        message: `₹${data.amount} bid placed on Poll ID: ${data.pollId.slice(-5)}`,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
      }, ...prev].slice(0, 50)); 
    });

    socket.on('tokenPurchased', (data) => {
      setActivities(prev => [{
        id: Date.now().toString() + Math.random(),
        type: 'TOKEN',
        message: `Token #${data.tokenNumber} purchased on Poll ID: ${data.pollId.slice(-5)}`,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
      }, ...prev].slice(0, 50));
    });

    return () => socket.disconnect();
  }, []);

  // --- FETCH ALL USER DATA ---
  useEffect(() => {
    fetch('http://localhost:5000/api/admin/users')
      .then(res => res.json())
      .then(data => setUsers(data))
      .catch(err => console.error("Failed to load users:", err));
  }, []);

  // --- ADMIN ACTIONS ---
  const handleBanUser = async (user) => {
    const action = user.isBanned ? "Unban" : "Blacklist";
    if (!window.confirm(`🚨 Are you sure you want to ${action} ${user.name}?`)) return;

    try {
      const response = await fetch(`http://localhost:5000/api/admin/users/${user._id}/ban`, { method: 'PUT' });
      if (response.ok) {
        setUsers(users.map(u => u._id === user._id ? { ...u, isBanned: !u.isBanned } : u));
      }
    } catch (error) {
      console.error("Error banning user:", error);
    }
  };

  const handleDeleteUser = async (userId, userName) => {
    if (!window.confirm(`⚠️ CRITICAL WARNING: Are you sure you want to PERMANENTLY delete ${userName}? This cannot be undone.`)) return;

    try {
      const response = await fetch(`http://localhost:5000/api/admin/users/${userId}`, { method: 'DELETE' });
      if (response.ok) {
        setUsers(users.filter(u => u._id !== userId));
      }
    } catch (error) {
      console.error("Error deleting user:", error);
    }
  };

  // --- SEARCH FILTER ---
  const filteredUsers = users.filter(u => 
    u.name?.toLowerCase().includes(searchTerm.toLowerCase()) || 
    u.email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    u._id?.includes(searchTerm) ||
    u.phoneNumber?.includes(searchTerm)
  );

  return (
    <div className="min-h-screen bg-slate-900 p-4 sm:p-6 pt-24 pb-24 text-white">
      <div className="max-w-7xl mx-auto">
        
        {/* Header & Search */}
        <div className="flex flex-col md:flex-row justify-between items-center mb-8 gap-4 border-b border-slate-700 pb-6">
          <div>
            <h1 className="text-3xl font-black tracking-wide flex items-center gap-3">
              <ShieldAlert className="text-yellow-500" size={32} /> 
              God-Mode Directory
            </h1>
            <p className="text-slate-400 mt-1">Total Registered Users: {users.length}</p>
          </div>
          
          <div className="relative w-full md:w-96">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" size={18} />
            <input 
              type="text"
              placeholder="Search by Name, Email, ID, or Phone..."
              className="w-full bg-slate-800 border border-slate-600 rounded-xl py-3 pl-10 pr-4 text-white focus:ring-2 focus:ring-blue-500 outline-none transition-all"
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
        </div>

        {/* --- GRID LAYOUT: Users on Left, Radar on Right --- */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          
          {/* LEFT: USER LIST (Takes up 2/3 of space) */}
          <div className="lg:col-span-2 flex flex-col gap-4">
            {filteredUsers.map(u => (
              <div key={u._id} className={`bg-slate-800 border rounded-2xl overflow-hidden transition-all shadow-lg ${u.isBanned ? 'border-red-500/50' : 'border-slate-700'}`}>
                
                {/* --- COMPACT VIEW (Always Visible) --- */}
                <div 
                  onClick={() => setExpandedUserId(expandedUserId === u._id ? null : u._id)}
                  className={`p-4 sm:p-6 flex flex-col sm:flex-row justify-between items-center gap-4 cursor-pointer hover:bg-slate-700/30 transition-colors ${u.isBanned ? 'bg-red-500/5' : ''}`}
                >
                  <div className="flex items-center gap-4 w-full sm:w-auto">
                    <div className="relative">
                      <img src={u.avatar || "https://www.svgrepo.com/show/382106/male-avatar-boy-face-man-user-9.svg"} className={`w-14 h-14 rounded-full border-2 object-cover ${u.isBanned ? 'border-red-500' : 'border-slate-500'}`} alt="avatar" />
                      {u.isBanned && <div className="absolute -top-2 -right-2 bg-red-500 text-white text-[10px] font-black px-2 py-0.5 rounded-full">BANNED</div>}
                    </div>
                    
                    <div>
                      <h3 className="text-lg font-bold text-white flex items-center gap-2">
                        {u.name} 
                      </h3>
                      <p className="text-slate-400 text-xs font-mono bg-slate-900 px-2 py-0.5 rounded mt-1 w-max">ID: {u._id}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-6 w-full sm:w-auto justify-between sm:justify-end text-sm">
                    <div className="hidden md:block text-slate-400 text-right">
                      <p className="flex items-center justify-end gap-1"><Phone size={14}/> {u.phoneNumber || 'N/A'}</p>
                      <p className="flex items-center justify-end gap-1 mt-1 text-xs"><Clock size={12}/> Active {u.hoursSinceActive || 0}h ago</p>
                    </div>
                    <div className="text-slate-500">
                      {expandedUserId === u._id ? <ChevronUp size={24} /> : <ChevronDown size={24} />}
                    </div>
                  </div>
                </div>

                {/* --- DEEP DIVE EXPANDED VIEW --- */}
                <AnimatePresence>
                  {expandedUserId === u._id && (
                    <motion.div 
                      initial={{ height: 0, opacity: 0 }} 
                      animate={{ height: 'auto', opacity: 1 }} 
                      exit={{ height: 0, opacity: 0 }}
                      className="border-t border-slate-700 bg-slate-900/50"
                    >
                      <div className="p-4 sm:p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
                        
                        {/* Left Column: Stats & Data */}
                        <div className="space-y-4">
                          {/* Address */}
                          <div className="bg-slate-800 p-3 rounded-xl border border-slate-700">
                            <p className="text-slate-500 text-xs font-bold uppercase mb-1 flex items-center gap-1"><MapPin size={12} /> Shipping Address</p>
                            <p className="text-slate-300 text-sm">{u.address || <span className="italic text-slate-600">No address provided.</span>}</p>
                          </div>
                          
                          {/* Current Bids */}
                          <div className="bg-slate-800 p-3 rounded-xl border border-slate-700">
                            <p className="text-slate-500 text-xs font-bold uppercase mb-2 flex items-center gap-1"><Activity size={12} /> Active Bids ({u.currentBids?.length || 0})</p>
                            {u.currentBids?.length > 0 ? (
                              <ul className="space-y-2">
                                {u.currentBids.map((bid, i) => (
                                  <li key={i} className="text-sm flex justify-between bg-slate-900 px-3 py-1.5 rounded-lg border border-slate-700">
                                    <span className="text-slate-300 truncate mr-2">{bid.pollTitle}</span>
                                    <span className="text-green-400 font-bold">₹{bid.amount}</span>
                                  </li>
                                ))}
                              </ul>
                            ) : <p className="text-xs text-slate-500 italic">No active bids.</p>}
                          </div>

                          {/* Current Tokens */}
                          <div className="bg-slate-800 p-3 rounded-xl border border-slate-700">
                            <p className="text-slate-500 text-xs font-bold uppercase mb-2 flex items-center gap-1"><Trophy size={12} /> Active Tokens ({u.currentTokens?.length || 0})</p>
                            {u.currentTokens?.length > 0 ? (
                              <div className="flex flex-wrap gap-2">
                                {u.currentTokens.map((t, i) => (
                                  <span key={i} className="bg-blue-600/20 border border-blue-500/50 text-blue-400 text-xs font-bold px-2 py-1 rounded-md" title={t.pollTitle}>
                                    #{t.tokenNumber}
                                  </span>
                                ))}
                              </div>
                            ) : <p className="text-xs text-slate-500 italic">No active tokens.</p>}
                          </div>
                        </div>

                        {/* Right Column: Admin Actions */}
                        <div className="flex flex-col justify-between space-y-4">
                          
                          {/* Summary Stats */}
                          <div className="grid grid-cols-2 gap-4">
                            <div className="bg-slate-800 p-4 rounded-xl border border-slate-700 text-center">
                              <p className="text-slate-500 text-xs font-bold uppercase mb-1">Total Wins</p>
                              <span className="text-2xl font-black text-yellow-500">{u.winCount || 0}</span>
                            </div>
                            <div className="bg-slate-800 p-4 rounded-xl border border-slate-700 text-center">
                              <p className="text-slate-500 text-xs font-bold uppercase mb-1">Wallet Balance</p>
                              <span className="text-2xl font-black text-green-400">₹{u.balance || 0}</span>
                            </div>
                          </div>

                          {/* Control Buttons */}
                          <div className="space-y-3 pt-4 border-t border-slate-700/50 mt-auto">
                            
                            {/* Message Button */}
                            <button 
                             onClick={() => window.dispatchEvent(new CustomEvent('openChat', { detail: u }))}
                              className="w-full bg-blue-600 hover:bg-blue-500 text-white font-bold py-3 rounded-xl flex items-center justify-center gap-2 transition-all shadow-lg"
                            >
                              <MessageSquare size={18} /> Open Direct Message
                            </button>

                            <div className="grid grid-cols-2 gap-3">
                              {/* Ban/Unban Button */}
                              <button 
                                onClick={() => handleBanUser(u)}
                                className={`font-bold py-3 rounded-xl flex items-center justify-center gap-2 transition-all shadow-lg border ${
                                  u.isBanned 
                                  ? 'bg-slate-800 text-slate-300 border-slate-600 hover:bg-slate-700' 
                                  : 'bg-orange-500/10 text-orange-500 border-orange-500/50 hover:bg-orange-500 hover:text-white'
                                }`}
                              >
                                <Ban size={18} /> {u.isBanned ? "Unban User" : "Blacklist"}
                              </button>

                              {/* Delete Button */}
                              <button 
                                onClick={() => handleDeleteUser(u._id, u.name)}
                                className="bg-red-500/10 text-red-500 border border-red-500/50 hover:bg-red-600 hover:text-white hover:border-red-600 font-bold py-3 rounded-xl flex items-center justify-center gap-2 transition-all shadow-lg"
                              >
                                <Trash2 size={18} /> Delete
                              </button>
                            </div>
                          </div>

                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            ))}
            
            {filteredUsers.length === 0 && (
              <div className="text-center py-12 text-slate-500 bg-slate-800/50 rounded-2xl border border-slate-700 border-dashed">
                No users found matching "{searchTerm}".
              </div>
            )}
          </div>

          {/* --- RIGHT: LIVE ACTIVITY RADAR (Phase 5) --- */}
          <div className="lg:col-span-1">
            <div className="bg-slate-900 rounded-2xl border border-slate-800 shadow-2xl overflow-hidden h-[600px] flex flex-col sticky top-24">
              
              <div className="p-4 bg-slate-800 border-b border-slate-700 flex items-center justify-between font-bold text-white">
                <div className="flex items-center gap-2">
                  <Activity size={18} className="text-red-500" /> Live Audit Log
                </div>
                <span className="flex h-3 w-3 relative">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-3 w-3 bg-red-500"></span>
                </span>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-3 custom-scrollbar bg-slate-950/50">
                <AnimatePresence>
                  {activities.length === 0 ? (
                    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="h-full flex flex-col items-center justify-center text-slate-600">
                      <Activity size={48} className="mb-4 opacity-20" />
                      <p className="text-sm font-bold tracking-widest uppercase">Radar Active</p>
                      <p className="text-xs">Waiting for network activity...</p>
                    </motion.div>
                  ) : (
                    activities.map((act) => (
                      <motion.div 
                        key={act.id}
                        initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }}
                        className={`p-3 rounded-xl border flex items-start gap-3 ${
                          act.type === 'BID' 
                          ? 'bg-purple-900/10 border-purple-500/30 text-purple-200' 
                          : 'bg-blue-900/10 border-blue-500/30 text-blue-200'
                        }`}
                      >
                        <div className={`mt-0.5 p-1.5 rounded-lg ${act.type === 'BID' ? 'bg-purple-500/20 text-purple-400' : 'bg-blue-500/20 text-blue-400'}`}>
                          {act.type === 'BID' ? <Gavel size={14} /> : <Ticket size={14} />}
                        </div>
                        <div>
                          <p className="text-sm font-bold">{act.message}</p>
                          <p className="text-[10px] text-slate-500 font-mono mt-1">{act.time}</p>
                        </div>
                      </motion.div>
                    ))
                  )}
                </AnimatePresence>
              </div>

            </div>
          </div>
          {/* --- END RIGHT COLUMN --- */}

        </div>
      </div>
      
      {socketInstance && <ChatBox socket={socketInstance} user={user} />}
    </div>
  );
};

export default AdminUsers;