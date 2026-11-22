import { apiFetch } from '../lib/api';
import React, { useState, useEffect } from 'react';
import { Search, User, MessageCircle, Clock } from 'lucide-react';
import ChatBox from '../components/ChatBox';

const Inbox = ({ socket, user }) => {
  const [conversations, setConversations] = useState([]);
  const [selectedUser, setSelectedUser] = useState(null);

  useEffect(() => {
    apiFetch('/messages/conversations')
      .then(res => res.json())
      .then(data => setConversations(data));
  }, []);

  return (
    <div className="min-h-screen bg-slate-900 pt-20 flex">
      {/* Sidebar: Conversation List */}
      <div className="w-full md:w-80 border-r border-slate-800 bg-slate-900/50 overflow-y-auto">
        <div className="p-4 border-b border-slate-800">
          <h2 className="text-xl font-black text-white">Messages</h2>
        </div>
        {conversations.map((conv) => (
          <div 
            key={conv._id}
            onClick={() => setSelectedUser(conv.userDetails)}
            className={`p-4 border-b border-slate-800 cursor-pointer transition-colors ${selectedUser?._id === conv._id ? 'bg-blue-600/20' : 'hover:bg-slate-800'}`}
          >
            <div className="flex items-center gap-3">
              <img src={conv.userDetails.avatar} className="w-12 h-12 rounded-full border border-slate-700" alt="avatar" />
              <div className="flex-1 overflow-hidden">
                <h4 className="text-white font-bold truncate">{conv.userDetails.name}</h4>
                <p className="text-slate-400 text-xs truncate">
                  {conv.lastImage ? 'ðŸ“· Image' : conv.lastMessage}
                </p>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Main Chat Area */}
      <div className="hidden md:flex flex-1 items-center justify-center bg-slate-950">
        {selectedUser ? (
          <div className="text-center">
            <h3 className="text-slate-500 font-bold">Chatting with {selectedUser.name}</h3>
            <p className="text-slate-600 text-sm">Use the floating ChatBox to reply</p>
          </div>
        ) : (
          <div className="text-center text-slate-600">
            <MessageCircle size={48} className="mx-auto mb-2 opacity-20" />
            <p>Select a user to start negotiating</p>
          </div>
        )}
      </div>

      {/* Reusing your ChatBox component */}
      {selectedUser && <ChatBox socket={socket} user={user} forceOpenUser={selectedUser} />}
    </div>
  );
};

export default Inbox;