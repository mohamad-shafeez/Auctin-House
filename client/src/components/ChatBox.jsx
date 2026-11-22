import { apiFetch } from '../lib/api';
// client/src/components/ChatBox.jsx
import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { MessageSquare, X, Send, Image as ImageIcon, Smile, Loader2, Bell } from 'lucide-react';

const ChatBox = ({ socket, user }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([]);
  const [newMessage, setNewMessage] = useState('');
  const [activeChatUser, setActiveChatUser] = useState(null); 
  const [isUploading, setIsUploading] = useState(false);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false); // NEW: Loading state
  const [reactingTo, setReactingTo] = useState(null);
  const [toastMsg, setToastMsg] = useState(''); 
  const messagesEndRef = useRef(null);
const [replyingTo, setReplyingTo] = useState(null);
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // --- 1. FETCH CHAT HISTORY FROM MONGODB ---
  useEffect(() => {
    if (!isOpen || !user) return;

    const fetchHistory = async () => {
      // Determine whose history to fetch (User fetches their own, Admin fetches the active user's)
      const fetchId = user.role === 'admin' ? (activeChatUser ? activeChatUser._id : null) : user._id;
      
      if (!fetchId) return;

      setIsLoadingHistory(true);
      try {
        const response = await apiFetch(`/messages/${fetchId}`);
        const data = await response.json();
        
const formattedMessages = data.map(msg => ({
  id: msg._id || msg.id, 
  text: msg.text,
  imageUrl: msg.imageUrl,
  senderId: msg.senderId,
  senderRole: msg.isAdmin ? 'admin' : 'user',
  timestamp: msg.createdAt || msg.timestamp,
  reaction: msg.reaction, 
  replyTo: msg.replyTo    
}));
        
        setMessages(formattedMessages);
      } catch (error) {
        console.error("Failed to load chat history:", error);
      } finally {
        setIsLoadingHistory(false);
      }
    };

    fetchHistory();
  }, [isOpen, activeChatUser, user]);

  // --- 2. LISTEN FOR ADMIN DIRECTORY CLICKS ---
  useEffect(() => {
    const handleOpenChat = (event) => {
      setIsOpen(true);
      if (user?.role === 'admin') {
        setActiveChatUser(event.detail); 
        setMessages([]); // Clear until history fetches
      }
    };
    window.addEventListener('openChat', handleOpenChat);
    return () => window.removeEventListener('openChat', handleOpenChat);
  }, [user]);

  // --- 3. SOCKET LISTENERS & NOTIFICATIONS ---
  useEffect(() => {
    if (!socket || !user) return;

    socket.emit('registerUser', { 
      userId: user._id, 
      role: user.role, 
      name: user.name, 
      phone: user.phoneNumber 
    });

    const handleIncomingMessage = (message) => {
      if (message.senderId === user._id) return; // Ignore our own echoes

      if (user.role === 'admin') {
        if (activeChatUser && (message.senderId === activeChatUser._id || message.targetUserId === activeChatUser._id)) {
          setMessages((prev) => prev.some(m => m.id === message.id) ? prev : [...prev, message]);
        } else {
          setToastMsg(`ðŸ“© New message from ID: ${message.senderId.slice(-5)}`);
          setTimeout(() => setToastMsg(''), 5000);
        }
      } else {
        // NORMAL USER
        setMessages((prev) => prev.some(m => m.id === message.id) ? prev : [...prev, message]);
        
        if (!isOpen) {
          setToastMsg('ðŸ’¬ Support Admin just sent you a message!');
          setTimeout(() => setToastMsg(''), 6000);
        }
      }
    };

    socket.on('receiveMessage', handleIncomingMessage);

    socket.on('systemNotification', (msg) => {
      setToastMsg(msg);
      setTimeout(() => setToastMsg(''), 5000); 
    });

    socket.on('messageReacted', ({ messageId, emoji }) => {
      setMessages((prev) => prev.map(msg => 
        msg.id === messageId ? { ...msg, reaction: emoji } : msg
      ));
    });

    return () => {
      socket.off('receiveMessage', handleIncomingMessage);
      socket.off('systemNotification');
      socket.off('messageReacted');
    };
  }, [socket, user, activeChatUser, isOpen]);

  // --- 4. SEND TEXT MESSAGE ---
const handleSendMessage = (e) => {
    e?.preventDefault();
    if (!newMessage.trim()) return;

    const msgData = {
      id: Date.now().toString(),
      text: newMessage,
      senderId: user._id,
      senderRole: user.role,
      targetUserId: activeChatUser ? activeChatUser._id : 'admin',
      timestamp: new Date().toISOString(),
      reaction: null,
      replyTo: replyingTo ? { 
        id: replyingTo.id, 
        text: replyingTo.text, 
        imageUrl: replyingTo.imageUrl 
      } : null
    };

    setMessages((prev) => [...prev, msgData]);
    socket.emit('sendMessage', msgData);
    setNewMessage('');
    setReplyingTo(null); 
  };

  // --- 5. ADMIN ONLY: SEND IMAGE ---
  const handleImageUpload = async (e) => {
    if (user.role !== 'admin') return;
    const file = e.target.files[0];
    if (!file) return;

    setIsUploading(true);
    const formData = new FormData();
    formData.append('image', file);

    try {
      const response = await apiFetch('/admin/chat/upload', {
        method: 'POST',
        body: formData
      });
      const data = await response.json();

      if (response.ok) {
        const msgData = {
          id: Date.now().toString(),
          text: '',
          imageUrl: data.imageUrl,
          senderId: user._id,
          senderRole: user.role,
          targetUserId: activeChatUser ? activeChatUser._id : 'admin',
          timestamp: new Date().toISOString(),
          reaction: null
        };
        setMessages((prev) => [...prev, msgData]);
        socket.emit('sendMessage', msgData);
      }
    } catch (error) {
      alert("Failed to send image.");
    } finally {
      setIsUploading(false);
    }
  };

  const handleReact = (messageId, emoji) => {
    socket.emit('reactMessage', {
      messageId,
      emoji,
      targetRoom: activeChatUser ? activeChatUser._id : 'admin'
    });
    setMessages((prev) => prev.map(msg => msg.id === messageId ? { ...msg, reaction: emoji } : msg));
    setReactingTo(null); 
  };

  const EMOJIS = ['â¤ï¸', 'ðŸ˜‚', 'ðŸ˜®', 'ðŸ˜¢', 'ðŸ”¥', 'ðŸ‘'];

  return (
    <>
      <AnimatePresence>
        {toastMsg && (
          <motion.div 
            initial={{ opacity: 0, y: -50 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -50 }}
            className="fixed top-20 left-1/2 -translate-x-1/2 z-[100] bg-blue-600/90 backdrop-blur-md text-white px-6 py-3 rounded-full shadow-2xl flex items-center gap-3 font-bold border border-blue-400/50"
          >
            <Bell size={18} className="animate-bounce" />
            {toastMsg}
          </motion.div>
        )}
      </AnimatePresence>

      {!isOpen && (
        <motion.button 
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          onClick={() => setIsOpen(true)}
          className={`fixed bottom-6 right-6 text-white p-4 rounded-full shadow-[0_0_20px_rgba(37,99,235,0.4)] transition-colors z-50 flex items-center justify-center ${user?.role === 'admin' ? 'bg-yellow-600 hover:bg-yellow-500 shadow-yellow-500/40' : 'bg-blue-600 hover:bg-blue-500'}`}
        >
          <MessageSquare size={28} />
        </motion.button>
      )}

      <AnimatePresence>
        {isOpen && (
          <motion.div 
            initial={{ opacity: 0, y: 50, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 50, scale: 0.9 }}
            className="fixed bottom-6 right-6 w-[350px] sm:w-[400px] h-[550px] bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl flex flex-col overflow-hidden z-50"
          >
            {/* Header stays exactly as you want it */}
            <div className="bg-slate-800 p-4 border-b border-slate-700 flex justify-between items-center shadow-md z-10">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-blue-600/20 rounded-full flex items-center justify-center border border-blue-500/50">
                  <MessageSquare size={18} className="text-blue-400" />
                </div>
                <div>
                  <h3 className="font-bold text-white leading-tight">
                    {user?.role === 'admin' && activeChatUser ? activeChatUser.name : 'Support Chat'}
                  </h3>
                  {user?.role === 'admin' && activeChatUser && (
                    <p className="text-[10px] text-slate-400 font-mono mt-0.5">
                      ID: {activeChatUser._id.slice(-5)} | ðŸ“ž {activeChatUser.phoneNumber || 'No Phone'}
                    </p>
                  )}
                  {(!user?.role || user?.role !== 'admin' || !activeChatUser) && (
                    <p className="text-xs text-green-400 flex items-center gap-1">
                      <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></span> Online
                    </p>
                  )}
                </div>
              </div>
              <button onClick={() => setIsOpen(false)} className="text-slate-400 hover:text-white transition-colors">
                <X size={24} />
              </button>
            </div>

            {/* Messages Area */}
            <div className="flex-1 p-4 overflow-y-auto custom-scrollbar flex flex-col gap-4 bg-slate-900/50 relative">
              {isLoadingHistory ? (
                <div className="flex-1 flex flex-col items-center justify-center text-slate-500">
                  <Loader2 size={32} className="animate-spin text-blue-500 mb-2" />
                  <p className="text-sm">Loading chat history...</p>
                </div>
              ) : messages.length === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center text-slate-500 opacity-60">
                  <MessageSquare size={40} className="mb-2" />
                  <p className="text-sm">Start a conversation...</p>
                </div>
              ) : (
                messages.map((msg, idx) => {
                  const isMe = msg.senderId === user._id;
                  return (
                    <div key={msg.id || idx} className={`flex flex-col ${isMe ? 'items-end' : 'items-start'} relative group`}>
                      
                      <AnimatePresence>
                        {reactingTo === msg.id && (
                          <motion.div 
                            initial={{ opacity: 0, y: 10, scale: 0.8 }}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            exit={{ opacity: 0, scale: 0.8 }}
                            className={`absolute -top-10 ${isMe ? 'right-0' : 'left-0'} bg-slate-800 border border-slate-600 p-1.5 rounded-full shadow-xl flex gap-1 z-20`}
                          >
                            {EMOJIS.map(e => (
                              <button key={e} onClick={() => handleReact(msg.id, e)} className="hover:scale-125 transition-transform text-xl px-1">{e}</button>
                            ))}
                          </motion.div>
                        )}
                      </AnimatePresence>

                      <div className="flex items-center gap-2">
                        {!isMe && (
                          <button onClick={() => setReactingTo(reactingTo === msg.id ? null : msg.id)} className="opacity-0 group-hover:opacity-100 transition-opacity text-slate-500 hover:text-slate-300">
                            <Smile size={16} />
                          </button>
                        )}

                        <div className={`relative px-4 py-2.5 max-w-[250px] rounded-2xl shadow-md ${
                          isMe ? 'bg-blue-600 text-white rounded-br-sm' : 'bg-slate-800 text-slate-200 border border-slate-700 rounded-bl-sm'
                        }`}>
                          {msg.imageUrl ? <img src={msg.imageUrl} alt="chat attachment" className="rounded-lg w-full object-cover mb-1" /> : <p className="text-sm break-words">{msg.text}</p>}
                          {msg.reaction && <div className={`absolute -bottom-3 ${isMe ? '-left-2' : '-right-2'} bg-slate-800 border border-slate-700 rounded-full px-1.5 py-0.5 text-sm shadow-sm`}>{msg.reaction}</div>}
                        </div>

                        {isMe && (
                          <button onClick={() => setReactingTo(reactingTo === msg.id ? null : msg.id)} className="opacity-0 group-hover:opacity-100 transition-opacity text-slate-500 hover:text-slate-300">
                            <Smile size={16} />
                          </button>
                        )}
                      </div>
                      <span className="text-[10px] text-slate-500 mt-1 px-1">
                        {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                  );
                  <div className={`flex items-center gap-2 group`}>
  {/* The Reply Button */}
  <button 
    onClick={() => setReplyingTo(msg)} 
    className="opacity-0 group-hover:opacity-100 transition-opacity p-1.5 bg-slate-800 rounded-full text-slate-400 hover:text-white"
  >
    <Reply size={14} />
  </button>

  {/* Your existing bubble content here */}
  <div className={`px-4 py-2.5 ...`}>
    {msg.replyTo && (
      <div className="text-[10px] text-slate-500 border-l-2 border-blue-500 pl-2 mb-1 bg-black/20 p-1 rounded">
        {msg.replyTo.text || 'ðŸ“· Image'}
      </div>
    )}
    {/* ... text or image ... */}
  </div>
</div>
                })
              )}
              {isUploading && (
                <div className="flex items-end gap-2">
                  <div className="bg-slate-800 p-3 rounded-2xl rounded-bl-sm border border-slate-700 flex items-center gap-2 text-slate-400 text-sm">
                    <Loader2 size={16} className="animate-spin text-blue-500" /> Uploading image...
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>
{/* --- REPLY PREVIEW (WhatsApp Style) --- */}
<AnimatePresence>
  {replyingTo && (
    <motion.div 
      initial={{ height: 0, opacity: 0 }} 
      animate={{ height: 'auto', opacity: 1 }} 
      exit={{ height: 0, opacity: 0 }} 
      className="bg-slate-900 rounded-lg p-2 mb-2 border-l-4 border-blue-500 flex justify-between items-center overflow-hidden"
    >
      <div className="text-xs text-slate-400">
        <p className="font-bold text-blue-400">Replying to</p>
        <p className="truncate w-64">{replyingTo.text || 'ðŸ“· Image'}</p>
      </div>
      <button onClick={() => setReplyingTo(null)} className="text-slate-500 hover:text-white">
        <X size={14}/>
      </button>
    </motion.div>
  )}
</AnimatePresence>
            {/* Input Area */}
            <form onSubmit={handleSendMessage} className="p-3 bg-slate-800 border-t border-slate-700 flex items-end gap-2">
              {user?.role === 'admin' && (
                <label className="p-2.5 text-slate-400 hover:text-blue-400 hover:bg-slate-700 rounded-xl cursor-pointer transition-colors shrink-0">
                  <ImageIcon size={20} />
                  <input type="file" accept="image/*" className="hidden" onChange={handleImageUpload} disabled={isUploading} />
                </label>
              )}
              <input 
                type="text" 
                value={newMessage}
                onChange={(e) => setNewMessage(e.target.value)}
                placeholder="Message..." 
                className="flex-1 bg-slate-900 border border-slate-700 text-white rounded-xl px-4 py-2.5 focus:ring-1 focus:ring-blue-500 outline-none text-sm"
              />
              <button type="submit" disabled={!newMessage.trim() || isUploading} className="p-2.5 bg-blue-600 text-white rounded-xl hover:bg-blue-500 disabled:opacity-50 transition-colors shrink-0 shadow-lg">
                <Send size={18} className="ml-0.5" />
              </button>
            </form>

          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};

export default ChatBox;