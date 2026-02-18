// client/src/App.jsx
import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { auth } from './firebase';
import { onAuthStateChanged } from 'firebase/auth';

// --- PAGES ---
import LoginRegister from './pages/LoginRegister';
import Dashboard from './pages/Dashboard';
import LiveBidding from './pages/LiveBidding'; // Your Live Panel
import AdminPanel from './pages/AdminPanel';
import AdminUsers from './pages/AdminUsers'; // God-Mode
import Profile from './pages/Profile';
import AuctionPage from './pages/AuctionPage'; // New Shareable Link Page

// --- COMPONENTS ---
import Navbar from './components/Navbar';
import WinnerPopup from './components/WinnerPopup'; 

const App = () => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  // 1. Firebase & MongoDB Sync Logic
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        try {
          const response = await fetch('http://localhost:5000/api/auth/sync', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              uid: firebaseUser.uid,
              name: firebaseUser.displayName || 'Lucky Player',
              email: firebaseUser.email || '',
              phoneNumber: firebaseUser.phoneNumber || '',
              avatar: firebaseUser.photoURL || 'https://www.svgrepo.com/show/382106/male-avatar-boy-face-man-user-9.svg',
            }),
          });
          
          const dbUser = await response.json();
          setUser(dbUser); 
        } catch (error) {
          console.error("Error syncing with backend:", error);
        }
      } else {
        setUser(null);
      }
      setLoading(false); 
    });

    return () => unsubscribe();
  }, []);

  // 2. Custom "Loading Draw" Screen
  if (loading) {
    return (
      <div className="min-h-screen bg-slate-900 flex flex-col justify-center items-center">
        <div className="w-16 h-16 border-4 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
        <p className="text-white mt-4 font-bold tracking-widest uppercase">Syncing Auction House...</p>
      </div>
    );
  }

  return (
    <Router>
      {/* 3. Global Components (Winner Popup & Navbar) */}
      {user && <WinnerPopup user={user} />}
      {user && <Navbar user={user} setUser={setUser} />}
      
      {/* 4. Main Page Container */}
      <div className={`bg-slate-900 min-h-screen ${user ? 'pt-16' : ''}`}>
        <Routes>
          {/* Public Login Route */}
          <Route 
            path="/login" 
            element={!user ? <LoginRegister /> : <Navigate to="/" />} 
          />

          {/* Core User Routes */}
          <Route 
            path="/" 
            element={user ? <Dashboard user={user} /> : <Navigate to="/login" />} 
          />
          
          <Route 
            path="/auction" 
            element={user ? <LiveBidding user={user} /> : <Navigate to="/login" />} 
          />

          <Route 
            path="/profile" 
            element={user ? <Profile user={user} setUser={setUser} /> : <Navigate to="/login" />} 
          />

          {/* New Shareable Single Auction Page */}
          <Route 
            path="/auction/:id" 
            element={user ? <AuctionPage user={user} /> : <Navigate to="/login" />} 
          />
          
          {/* Admin Protected Routes */}
          <Route 
            path="/admin" 
            element={user?.role === 'admin' ? <AdminPanel user={user} /> : <Navigate to="/" />} 
          />
          
          <Route 
            path="/admin/users" 
            element={user?.role === 'admin' ? <AdminUsers user={user} /> : <Navigate to="/" />} 
          />

          {/* Fallback to Dashboard */}
          <Route path="*" element={<Navigate to="/" />} />
        </Routes>
      </div>
    </Router>
  );
};

export default App;