import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Trash2, Grid3x3, Clock, Search, Copy, LayoutGrid, List, Edit, FileJson, FileImage, FileText, AlertTriangle, X } from 'lucide-react';
import { toast } from 'sonner';
import axios from 'axios';
import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

// Confirmation Modal Component
const ConfirmModal = ({ isOpen, onClose, onConfirm, title, message, confirmText = 'Delete' }) => {
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4" onClick={onClose}>
      <div className="bg-card p-6 rounded-2xl border border-border max-w-md w-full shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-3 mb-4">
          <div className="p-2 rounded-full bg-destructive/10">
            <AlertTriangle className="h-6 w-6 text-destructive" />
          </div>
          <h3 className="text-xl font-bold font-chivo">{title}</h3>
        </div>
        <p className="text-muted-foreground mb-6">{message}</p>
        <div className="flex gap-3">
          <button onClick={onClose} className="flex-1 h-11 rounded-xl bg-secondary font-semibold hover:bg-secondary/80">Cancel</button>
          <button onClick={onConfirm} className="flex-1 h-11 rounded-xl bg-destructive text-destructive-foreground font-bold hover:opacity-90">{confirmText}</button>
        </div>
      </div>
    </div>
  );
};

const History = () => {
  const { user, token } = useAuth();
  const navigate = useNavigate();
  const [floorplans, setFloorplans] = useState([]);
  const [filteredFloorplans, setFilteredFloorplans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState('grid');
  const [confirmModal, setConfirmModal] = useState({ isOpen: false, title: '', message: '', onConfirm: null });

  useEffect(() => {
    if (!user) {
      navigate('/login');
      return;
    }
    fetchFloorplans();
  }, [user, navigate]);

  useEffect(() => {
    if (searchQuery.trim()) {
      setFilteredFloorplans(floorplans.filter((fp) => fp.name.toLowerCase().includes(searchQuery.toLowerCase())));
    } else {
      setFilteredFloorplans(floorplans);
    }
  }, [searchQuery, floorplans]);

  const fetchFloorplans = async () => {
    try {
      const response = await axios.get(`${API}/floorplans`, { headers: { Authorization: `Bearer ${token}` } });
      setFloorplans(response.data);
      setFilteredFloorplans(response.data);
    } catch (error) {
      if (error.response?.status === 401) {
        toast.error('Session expired. Please login again.');
        navigate('/login');
      } else {
        toast.error('Failed to load floor plans');
      }
    } finally {
      setLoading(false);
    }
  };

  const deleteFloorplan = (id, name) => {
    setConfirmModal({
      isOpen: true,
      title: 'Delete Floor Plan',
      message: `Are you sure you want to delete "${name}"? This action cannot be undone.`,
      onConfirm: async () => {
        try {
          await axios.delete(`${API}/floorplans/${id}`, { headers: { Authorization: `Bearer ${token}` } });
          setFloorplans(floorplans.filter((fp) => fp.id !== id));
          toast.success('Floor plan deleted');
        } catch (error) {
          if (error.response?.status === 401) {
            toast.error('Session expired. Please login again.');
            navigate('/login');
          } else {
            toast.error(error.response?.data?.detail || 'Failed to delete floor plan');
          }
        }
        setConfirmModal({ isOpen: false });
      }
    });
  };

  const copyFloorplan = async (id, name) => {
    const hasActiveSubscription = user.subscription_expires && new Date(user.subscription_expires) > new Date();
    if (!hasActiveSubscription) {
      toast.error('Subscription expired! Please renew.');
      navigate('/subscription');
      return;
    }
    try {
      const response = await axios.post(`${API}/floorplans/copy`, { source_id: id, new_name: `${name} (Copy)` }, { headers: { Authorization: `Bearer ${token}` } });
      setFloorplans([response.data, ...floorplans]);
      toast.success('Floor plan copied');
    } catch (error) {
      if (error.response?.status === 401) {
        toast.error('Session expired. Please login again.');
        navigate('/login');
      } else {
        toast.error(error.response?.data?.detail || 'Failed to copy floor plan');
      }
    }
  };

  const downloadJSON = (floorplan) => {
    const blob = new Blob([JSON.stringify(floorplan.grid_data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${floorplan.name}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast.success('Downloaded as JSON');
  };

  if (loading) {
    return (
      <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-accent mx-auto mb-4"></div>
          <p className="text-muted-foreground">Loading your floor plans...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100vh-4rem)] py-6 md:py-12 px-4">
      <div className="max-w-7xl mx-auto">
        <div className="mb-6 md:mb-8">
          <h1 className="text-3xl md:text-4xl lg:text-5xl font-black font-chivo mb-2">Your Floor Plans</h1>
          <p className="text-muted-foreground text-sm md:text-base">View and manage all your saved designs</p>
        </div>

        <div className="mb-6 flex flex-col sm:flex-row gap-4 items-center justify-between">
          <div className="relative flex-1 max-w-md w-full">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search floor plans..."
              className="w-full h-11 md:h-12 pl-10 pr-4 rounded-xl border border-border bg-background focus:ring-2 focus:ring-accent/50 outline-none text-sm md:text-base"
            />
          </div>
          <div className="flex gap-2 bg-secondary rounded-lg p-1">
            <button 
              onClick={() => setViewMode('grid')} 
              className={`p-2 rounded transition-colors ${viewMode === 'grid' ? 'bg-background shadow' : 'hover:bg-background/50'}`}
              title="Grid view"
            >
              <LayoutGrid className="h-5 w-5" />
            </button>
            <button 
              onClick={() => setViewMode('list')} 
              className={`p-2 rounded transition-colors ${viewMode === 'list' ? 'bg-background shadow' : 'hover:bg-background/50'}`}
              title="List view"
            >
              <List className="h-5 w-5" />
            </button>
          </div>
        </div>

        {filteredFloorplans.length === 0 ? (
          <div className="text-center py-16">
            <Grid3x3 className="h-16 w-16 mx-auto mb-4 text-muted-foreground" />
            <h2 className="text-xl md:text-2xl font-bold mb-2">{searchQuery ? 'No matching floor plans' : 'No floor plans yet'}</h2>
            <p className="text-muted-foreground mb-6 text-sm md:text-base">{searchQuery ? 'Try a different search term' : 'Start creating your first floor plan'}</p>
            {!searchQuery && (
              <button 
                onClick={() => navigate('/editor')} 
                className="px-6 py-3 rounded-full bg-accent text-accent-foreground font-semibold hover:opacity-90 transition-opacity"
              >
                Create Floor Plan
              </button>
            )}
          </div>
        ) : viewMode === 'grid' ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {filteredFloorplans.map((floorplan) => (
              <div key={floorplan.id} className="group rounded-xl border border-border bg-card overflow-hidden hover:shadow-xl transition-all hover:border-accent/50">
                <div className="aspect-video bg-secondary/30 flex items-center justify-center overflow-hidden p-4">
                  {floorplan.thumbnail ? (
                    <img src={floorplan.thumbnail} alt={floorplan.name} className="w-full h-full object-contain" />
                  ) : (
                    <Grid3x3 className="h-12 w-12 text-muted-foreground" />
                  )}
                </div>
                <div className="p-3">
                  <h3 className="font-bold text-sm mb-1 truncate" title={floorplan.name}>{floorplan.name}</h3>
                  <div className="flex items-center gap-1 text-xs text-muted-foreground mb-3">
                    <Clock className="h-3 w-3" />
                    {new Date(floorplan.created_at).toLocaleDateString()}
                    {floorplan.grid_data?.rows && floorplan.grid_data?.cols && (
                      <span className="ml-2 font-mono">{floorplan.grid_data.rows}×{floorplan.grid_data.cols}</span>
                    )}
                  </div>
                  <div className="flex gap-1.5">
                    <button 
                      onClick={() => navigate('/editor', { state: { floorplan } })} 
                      className="flex-1 px-2 py-2 rounded-lg bg-accent text-accent-foreground hover:opacity-90 transition-opacity text-xs font-semibold flex items-center justify-center gap-1.5" 
                      title="Open in Editor"
                    >
                      <Edit className="h-3.5 w-3.5" />Edit
                    </button>
                    <button 
                      onClick={() => copyFloorplan(floorplan.id, floorplan.name)} 
                      className="p-2 rounded-lg bg-secondary hover:bg-secondary/80 transition-colors" 
                      title="Copy floor plan"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                    <button 
                      onClick={() => downloadJSON(floorplan)} 
                      className="p-2 rounded-lg bg-secondary hover:bg-secondary/80 transition-colors" 
                      title="Download as JSON"
                    >
                      <FileJson className="h-3.5 w-3.5" />
                    </button>
                    <button 
                      onClick={() => deleteFloorplan(floorplan.id, floorplan.name)} 
                      className="p-2 rounded-lg bg-destructive/10 text-destructive hover:bg-destructive/20 transition-colors" 
                      title="Delete floor plan"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="space-y-2">
            {filteredFloorplans.map((floorplan) => (
              <div key={floorplan.id} className="flex items-center gap-4 p-3 md:p-4 rounded-xl border border-border bg-card hover:shadow-lg hover:border-accent/50 transition-all">
                <div className="w-16 h-16 md:w-24 md:h-24 rounded-lg bg-secondary/30 flex items-center justify-center overflow-hidden flex-shrink-0 p-2">
                  {floorplan.thumbnail ? (
                    <img src={floorplan.thumbnail} alt={floorplan.name} className="w-full h-full object-contain" />
                  ) : (
                    <Grid3x3 className="h-6 w-6 md:h-8 md:w-8 text-muted-foreground" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="font-bold font-chivo mb-1 truncate text-sm md:text-base" title={floorplan.name}>{floorplan.name}</h3>
                  <div className="flex items-center gap-2 text-xs md:text-sm text-muted-foreground flex-wrap">
                    <span className="flex items-center gap-1">
                      <Clock className="h-3 w-3 md:h-4 md:w-4" />
                      {new Date(floorplan.created_at).toLocaleDateString()}
                    </span>
                    {floorplan.grid_data?.rows && floorplan.grid_data?.cols && (
                      <>
                        <span className="hidden sm:inline">•</span>
                        <span className="font-mono">{floorplan.grid_data.rows}×{floorplan.grid_data.cols}</span>
                      </>
                    )}
                  </div>
                </div>
                <div className="flex gap-1.5 md:gap-2 flex-shrink-0">
                  <button 
                    onClick={() => navigate('/editor', { state: { floorplan } })} 
                    className="px-2 md:px-3 py-2 rounded-lg bg-accent text-accent-foreground font-semibold text-xs md:text-sm hover:opacity-90 transition-opacity flex items-center gap-1.5"
                    title="Open in Editor"
                  >
                    <Edit className="h-3.5 w-3.5 md:h-4 md:w-4" />
                    <span className="hidden sm:inline">Edit</span>
                  </button>
                  <button 
                    onClick={() => copyFloorplan(floorplan.id, floorplan.name)} 
                    className="p-2 rounded-lg bg-secondary hover:bg-secondary/80 transition-colors" 
                    title="Copy floor plan"
                  >
                    <Copy className="h-3.5 w-3.5 md:h-4 md:w-4" />
                  </button>
                  <button 
                    onClick={() => downloadJSON(floorplan)} 
                    className="p-2 rounded-lg bg-secondary hover:bg-secondary/80 transition-colors hidden sm:block" 
                    title="Download as JSON"
                  >
                    <FileJson className="h-4 w-4" />
                  </button>
                  <button 
                    onClick={() => deleteFloorplan(floorplan.id, floorplan.name)} 
                    className="p-2 rounded-lg bg-destructive/10 text-destructive hover:bg-destructive/20 transition-colors" 
                    title="Delete floor plan"
                  >
                    <Trash2 className="h-3.5 w-3.5 md:h-4 md:w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Confirmation Modal */}
      <ConfirmModal 
        isOpen={confirmModal.isOpen}
        onClose={() => setConfirmModal({ isOpen: false })}
        onConfirm={confirmModal.onConfirm}
        title={confirmModal.title}
        message={confirmModal.message}
      />
    </div>
  );
};

export default History;
