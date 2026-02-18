import React, { useState } from 'react';
import { Camera, Save, User, Phone, Mail, MapPin } from 'lucide-react';

const Profile = ({ user, setUser }) => {
  // --- 1. ALL STATES (Consolidated to avoid "Already Declared" errors) ---
  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phoneNumber || '');
  const [address, setAddress] = useState(user?.address || ''); // Only one declaration
  const [photoPreview, setPhotoPreview] = useState(user?.avatar || "https://www.svgrepo.com/show/382106/male-avatar-boy-face-man-user-9.svg");
  const [selectedFile, setSelectedFile] = useState(null);
  const [isSaving, setIsSaving] = useState(false); // Only one declaration
  const [isLocating, setIsLocating] = useState(false); // Only one declaration

  // --- 2. IMAGE PREVIEW LOGIC ---
  const handlePhotoChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setSelectedFile(file);
      setPhotoPreview(URL.createObjectURL(file)); 
    }
  };

  // --- 3. GEOLOCATION LOGIC ---
  const handleGetLocation = () => {
    if (!navigator.geolocation) {
      alert("Geolocation is not supported by your browser");
      return;
    }
    
    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        try {
          const { latitude, longitude } = position.coords;
          const response = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}`
          );
          const data = await response.json();
          
          if (data && data.display_name) {
            setAddress(data.display_name); 
          }
        } catch (error) {
          console.error("Address fetch error:", error);
          alert("Could not fetch the street name. You can type it manually.");
        } finally {
          setIsLocating(false);
        }
      },
      () => {
        alert("Please allow location permissions in your browser.");
        setIsLocating(false);
      }
    );
  };

  // --- 4. BACKEND UPDATE LOGIC ---
  const handleUpdateProfile = async (e) => {
    e.preventDefault();
    setIsSaving(true);
    
    const formData = new FormData();
    formData.append('uid', user.uid); 
    formData.append('name', name);
    formData.append('phoneNumber', phone);
    formData.append('address', address); // Successfully linking address state

    if (selectedFile) {
      formData.append('avatar', selectedFile);
    }

    try {
      const response = await fetch('http://localhost:5000/api/auth/update-profile', {
        method: 'POST',
        body: formData, 
      });

      if (response.ok) {
        const updatedUser = await response.json();
        setUser(updatedUser); 
        alert("✅ Profile updated successfully!");
      } else {
        const errData = await response.json();
        alert(`❌ Failed: ${errData.message}`);
      }
    } catch (error) {
      console.error("Error saving profile frontend:", error);
      alert("Network error. Is your server running?");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="flex justify-center items-start min-h-[calc(100vh-4rem)] bg-slate-900 p-6 pt-12">
      <div className="w-full max-w-xl bg-slate-800 rounded-2xl border border-slate-700 shadow-2xl p-8">
        <h2 className="text-3xl font-bold text-white mb-8 border-b border-slate-700 pb-4">Profile Settings</h2>

        <form onSubmit={handleUpdateProfile} className="space-y-6">
          
          {/* Avatar Upload Section */}
          <div className="flex flex-col items-center justify-center mb-8">
            <div className="relative group">
              <img 
                src={photoPreview} 
                alt="Preview" 
                className="w-32 h-32 rounded-full border-4 border-slate-700 object-cover shadow-lg transition-transform group-hover:scale-105" 
              />
              <label className="absolute bottom-0 right-0 bg-blue-600 p-3 rounded-full cursor-pointer hover:bg-blue-500 transition shadow-lg border-2 border-slate-800">
                <Camera size={20} className="text-white" />
                <input type="file" className="hidden" accept="image/*" onChange={handlePhotoChange} />
              </label>
            </div>
            <p className="text-slate-400 text-sm mt-4 font-medium tracking-wide uppercase">Upload new photo</p>
          </div>

          {/* User Details Form */}
          <div className="space-y-5">
            <div>
              <label className="text-slate-400 text-sm font-bold mb-2 flex items-center gap-2"><User size={16}/> Full Name</label>
              <input 
                type="text" 
                value={name} 
                onChange={(e) => setName(e.target.value)} 
                className="w-full bg-slate-900/80 border border-slate-600 text-white rounded-xl py-3 px-4 focus:ring-2 focus:ring-blue-500 outline-none transition-all" 
              />
            </div>

            <div>
              <label className="text-slate-400 text-sm font-bold mb-2 flex items-center gap-2"><Phone size={16}/> Phone Number</label>
              <input 
                type="tel" 
                value={phone} 
                onChange={(e) => setPhone(e.target.value)} 
                className="w-full bg-slate-900/80 border border-slate-600 text-white rounded-xl py-3 px-4 focus:ring-2 focus:ring-blue-500 outline-none transition-all" 
              />
            </div>

            <div className="opacity-60">
              <label className="text-slate-400 text-sm font-bold mb-2 flex items-center gap-2"><Mail size={16}/> Email (Read Only)</label>
              <input 
                type="email" 
                value={user?.email || ''} 
                readOnly 
                className="w-full bg-slate-900 border border-slate-800 text-slate-500 rounded-xl py-3 px-4 cursor-not-allowed" 
              />
            </div>

            {/* Address Section - Now integrated inside the form flow */}
            <div className="pt-4 border-t border-slate-700">
              <div className="flex justify-between items-center mb-2">
                <label className="text-slate-400 text-sm font-bold flex items-center gap-2">
                  <MapPin size={16} /> Shipping Address
                </label>
                <button 
                  type="button" 
                  onClick={handleGetLocation}
                  disabled={isLocating}
                  className="text-xs bg-blue-600/20 text-blue-400 hover:bg-blue-600/40 px-3 py-1 rounded-full font-bold transition-colors"
                >
                  {isLocating ? 'Locating...' : 'Use My Location'}
                </button>
              </div>
              <textarea 
                value={address} 
                onChange={(e) => setAddress(e.target.value)} 
                placeholder="Enter your full shipping address or click 'Use My Location'"
                className="w-full bg-slate-900/80 border border-slate-600 text-white rounded-xl py-3 px-4 focus:ring-2 focus:ring-blue-500 outline-none transition-all resize-none h-24" 
              />
            </div>
          </div>

          <button 
            type="submit" 
            disabled={isSaving}
            className="w-full mt-8 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-bold py-4 rounded-xl flex items-center justify-center gap-2 transition-all shadow-lg shadow-blue-900/30 disabled:opacity-50 active:scale-95"
          >
            {isSaving ? <div className="w-6 h-6 border-2 border-white border-t-transparent rounded-full animate-spin"></div> : <><Save size={20} /> Save Profile Changes</>}
          </button>
        </form>
      </div>
    </div>
  );
};

export default Profile;