// client/src/components/Navbar.jsx
import React from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom'; 
import { auth } from '../firebase';
import { signOut } from 'firebase/auth';
import { clearAccessToken } from '../lib/api';
import { 
  LogOut, 
  LayoutDashboard, 
  Gavel, 
  ShieldAlert, 
  Coins, 
  ArrowLeft
} from 'lucide-react';

const Navbar = ({ user, setUser }) => {
  const navigate = useNavigate();
  const location = useLocation(); 

  const handleLogout = async () => {
    try {
      await signOut(auth);
      clearAccessToken();
      setUser(null);
      navigate('/login');
    } catch (error) {
      console.error("Error logging out:", error);
    }
  };

  return (
    // 🚨 FIXED: Changed z-50 to z-[100] so it ALWAYS stays on top!
    <nav className="bg-slate-900 border-b border-slate-700 fixed w-full top-0 left-0 z-[100] shadow-lg shadow-blue-900/20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          
          {/* Left Side: Back Button & Logo */}
          <div className="flex items-center gap-4">
            {location.pathname !== '/' && (
              <button 
                onClick={() => navigate(-1)} 
                className="flex items-center justify-center bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white p-2 rounded-xl transition-colors shadow-inner"
                title="Go Back"
              >
                <ArrowLeft size={18} />
              </button>
            )}

            <Link to="/" className="flex items-center gap-2 hover:opacity-80 transition-opacity">
              <span className="text-2xl">⚖️</span> 
              <span className="text-xl font-black text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-white tracking-widest uppercase hidden sm:block">
                AUCTION HOUSE
              </span>
            </Link>
          </div>

          {/* Center Navigation Links */}
          <div className="hidden md:flex items-center space-x-8">
            <Link to="/" className={`flex items-center gap-2 transition-colors font-semibold ${location.pathname === '/' ? 'text-blue-400' : 'text-slate-300 hover:text-white'}`}>
              <LayoutDashboard size={18} /> Board
            </Link>
            <Link to="/auction" className={`flex items-center gap-2 transition-colors font-semibold ${location.pathname === '/auction' ? 'text-blue-400' : 'text-slate-300 hover:text-white'}`}>
              <Gavel size={18} /> Live Auction
            </Link>
            
            {user?.role === 'admin' && (
              <Link to="/admin" className={`flex items-center gap-2 transition-colors font-bold px-3 py-1 rounded-lg ${location.pathname.includes('/admin') ? 'bg-yellow-500 text-slate-900' : 'text-yellow-400 hover:bg-yellow-400/10'}`}>
                <ShieldAlert size={18} /> Admin
              </Link>
            )}
          </div>

          {/* Right Side: Wallet & Profile */}
          <div className="flex items-center gap-4 sm:gap-6">
            <div className="hidden sm:flex items-center gap-2 bg-slate-800 px-3 py-1.5 rounded-full border border-slate-700 shadow-inner">
              <Coins size={16} className="text-yellow-400" />
              <span className="text-yellow-400 font-bold">{user?.balance || 0}</span>
            </div>
            
            <div className="flex items-center gap-4 border-l border-slate-700 pl-4 sm:pl-6">
              <Link 
                to="/profile" 
                className="flex items-center gap-2 hover:bg-slate-800 p-1.5 rounded-full transition-colors group"
                title="Profile Settings"
              >
                <img 
                  src={user?.avatar || "https://www.svgrepo.com/show/382106/male-avatar-boy-face-man-user-9.svg"} 
                  alt="Profile" 
                  className="w-9 h-9 rounded-full border-2 border-slate-600 group-hover:border-blue-400 object-cover transition-colors"
                />
              </Link>

              <button 
                onClick={handleLogout}
                className="text-slate-400 hover:text-red-400 hover:bg-slate-800 p-2 rounded-full transition-colors"
                title="Logout"
              >
                <LogOut size={20} />
              </button>
            </div>
          </div>

        </div>
      </div>
    </nav>
  );
};

export default Navbar;