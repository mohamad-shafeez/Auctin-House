import { apiFetch } from '../lib/api';
// client/src/pages/AdminPanel.jsx
import React, { useState } from 'react';
import { UploadCloud, Image as ImageIcon, Tag, DollarSign, PlusCircle, Timer, ShieldAlert, Users } from 'lucide-react'; 
import { Link } from 'react-router-dom';

const AdminPanel = ({ user }) => {
  const [pollType, setPollType] = useState('DRAW'); // Default to Token Grid
  const [title, setTitle] = useState('');
  const [price, setPrice] = useState('');
  const [endTime, setEndTime] = useState(''); 
  const [selectedImage, setSelectedImage] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [isUploading, setIsUploading] = useState(false);
  const [message, setMessage] = useState('');

  // Handle Image Selection & Preview
  const handleImageChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setSelectedImage(file);
      setImagePreview(URL.createObjectURL(file));
    }
  };

  // Submit the new Poll to the Node.js Backend
  const handleCreatePoll = async (e) => {
    e.preventDefault();
    if (!selectedImage) {
      setMessage('Please upload an image for the poll.');
      return;
    }

    setIsUploading(true);
    setMessage('');

    const formData = new FormData();
    formData.append('type', pollType);
    formData.append('title', title);
    formData.append('image', selectedImage); 

    if (pollType !== 'SOCIAL' && endTime) {
      formData.append('endTime', endTime);
    }

    if (pollType === 'DRAW') {
      formData.append('pricePerToken', price);
    } else if (pollType === 'BID') {
      formData.append('startingBid', price);
    }

    try {
      const response = await apiFetch('/polls/create', {
        method: 'POST',
        body: formData, 
      });

      if (response.ok) {
        setMessage('âœ… Poll created successfully!');
        setTitle('');
        setPrice('');
        setEndTime('');
        setSelectedImage(null);
        setImagePreview(null);
      } else {
        const errorData = await response.json();
        setMessage(`âŒ Error: ${errorData.message}`);
      }
    } catch (error) {
      console.error('Error creating poll:', error);
      setMessage('âŒ Server error. Make sure the backend is running.');
    } finally {
      setIsUploading(false);
    }
  };

  // Everything is now safely wrapped inside one main <div>
  return (
    <div className="min-h-screen bg-slate-900 p-6 md:p-12 pt-24 pb-20 overflow-y-auto">
      
      {/* GOD-MODE DIRECTORY BUTTON */}
      <div className="max-w-3xl mx-auto mb-8">
        <Link 
          to="/admin/users" 
          className="w-full bg-gradient-to-r from-yellow-500 to-orange-500 hover:from-yellow-400 hover:to-orange-400 text-slate-900 font-black py-4 px-8 rounded-2xl shadow-lg shadow-orange-500/20 flex items-center justify-center gap-3 transition-transform active:scale-95"
        >
          <Users size={24} />
          ENTER GOD-MODE USER DIRECTORY
        </Link>
      </div>

      {/* CREATE POLL FORM */}
      <div className="max-w-3xl mx-auto bg-slate-800 rounded-2xl border border-slate-700 shadow-2xl p-8">
        <div className="border-b border-slate-700 pb-6 mb-8">
          <h2 className="text-3xl font-bold text-white flex items-center gap-3">
            <PlusCircle className="text-blue-500" size={32} />
            Create New Poll
          </h2>
          <p className="text-slate-400 mt-2">Upload a photo and set up a new Token Draw or Live Auction.</p>
        </div>

        {message && (
          <div className={`p-4 mb-6 rounded-lg font-bold text-center ${message.includes('âœ…') ? 'bg-green-500/20 text-green-400' : 'bg-red-500/20 text-red-400'}`}>
            {message}
          </div>
        )}

        <form onSubmit={handleCreatePoll} className="space-y-6">
          
          <div className="grid grid-cols-3 gap-4 mb-8">
            {['DRAW', 'BID', 'SOCIAL'].map((type) => (
              <button
                key={type}
                type="button"
                onClick={() => setPollType(type)}
                className={`py-3 rounded-xl font-bold transition-all border ${
                  pollType === type 
                  ? 'bg-blue-600 border-blue-500 text-white shadow-lg shadow-blue-900/50' 
                  : 'bg-slate-900 border-slate-700 text-slate-400 hover:bg-slate-800'
                }`}
              >
                {type === 'DRAW' ? 'Token Grid' : type === 'BID' ? 'Live Auction' : 'Social Post'}
              </button>
            ))}
          </div>

          <div>
            <label className="text-slate-400 text-sm font-bold mb-2 flex items-center gap-2"><Tag size={16}/> Title / Item Name</label>
            <input 
              type="text" 
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Premium White Leghorn Chicken"
              className="w-full bg-slate-900 border border-slate-600 text-white rounded-xl py-3 px-4 focus:ring-2 focus:ring-blue-500 outline-none" 
            />
          </div>

          {pollType !== 'SOCIAL' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="text-slate-400 text-sm font-bold mb-2 flex items-center gap-2">
                  <DollarSign size={16}/> {pollType === 'DRAW' ? 'Price Per Token (â‚¹)' : 'Starting Bid (â‚¹)'}
                </label>
                <input 
                  type="number" 
                  required
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  placeholder="e.g., 500"
                  className="w-full bg-slate-900 border border-slate-600 text-white rounded-xl py-3 px-4 focus:ring-2 focus:ring-blue-500 outline-none" 
                />
              </div>

              <div>
                <label className="text-slate-400 text-sm font-bold mb-2 flex items-center gap-2">
                  <Timer size={16}/> Auction End Time
                </label>
                <input 
                  type="datetime-local" 
                  required 
                  value={endTime} 
                  onChange={(e) => setEndTime(e.target.value)} 
                  className="w-full bg-slate-900 border border-slate-600 text-slate-300 rounded-xl py-3 px-4 focus:ring-2 focus:ring-blue-500 outline-none" 
                  style={{ colorScheme: 'dark' }} 
                />
              </div>
            </div>
          )}

          <div className="mt-6">
            <label className="text-slate-400 text-sm font-bold mb-2 flex items-center gap-2"><ImageIcon size={16}/> Upload Photo</label>
            <div className="relative border-2 border-dashed border-slate-600 rounded-xl p-8 hover:bg-slate-900/50 transition-colors text-center group">
              <input 
                type="file" 
                accept="image/*" 
                onChange={handleImageChange}
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10" 
              />
              
              {imagePreview ? (
                <img src={imagePreview} alt="Preview" className="max-h-64 mx-auto rounded-lg shadow-lg object-contain" />
              ) : (
                <div className="flex flex-col items-center justify-center py-8 text-slate-400 group-hover:text-blue-400 transition-colors">
                  <UploadCloud size={48} className="mb-4" />
                  <p className="font-medium text-lg">Click or drag a photo here</p>
                  <p className="text-sm mt-2 opacity-75">Supports JPG, PNG, WEBP</p>
                </div>
              )}
            </div>
          </div>

          <button 
            type="submit" 
            disabled={isUploading}
            className="w-full mt-8 bg-gradient-to-r from-orange-600 to-red-600 hover:from-orange-500 hover:to-red-500 text-white font-bold py-4 rounded-xl flex items-center justify-center gap-2 transition-all shadow-lg shadow-orange-900/30 disabled:opacity-50"
          >
            {isUploading ? (
              <div className="w-6 h-6 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
            ) : (
              'ðŸš€ Launch to Feed'
            )}
          </button>
        </form>

      </div>
    </div>
  );
};

export default AdminPanel;