import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { Save, ChevronLeft, ChevronRight, Palette, Trash2, ZoomIn, ZoomOut, Maximize, RefreshCw, Undo, Redo, MousePointerClick, Hand, Pointer, FileJson, FileImage, FileText, X, AlertTriangle, GripVertical, Sparkles, Grid3x3 } from 'lucide-react';
import { toast } from 'sonner';
import axios from 'axios';
import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const EDITOR_STATE_KEY = 'makefloorplan_editor_state';

const SPECIAL_CELLS = [
  { id: 'empty', name: '', description: 'Empty Cell', color: 'transparent', borderColor: '#6b7280', textColor: '#9ca3af', showDot: true, special: true },
  { id: 'dummy', name: 'Dummy', description: 'Dummy Cell', color: '#6b7280', borderColor: '#4b5563', textColor: '#ffffff', showText: true, special: true },
  { id: 'vdd', name: 'VDD', description: 'Power Supply', color: '#4ade80', borderColor: '#22c55e', textColor: '#ffffff', showText: true, special: true },
  { id: 'vss', name: 'VSS', description: 'Ground', color: '#a855f7', borderColor: '#9333ea', textColor: '#ffffff', showText: true, special: true },
];

const DEFAULT_DEVICES = [
  { id: 'nmos_cm', name: 'N-CM', description: 'NMOS Current Mirror', color: '#3b82f6', borderColor: '#22c55e', textColor: '#ffffff', type: 'nmos' },
  { id: 'nmos_dp', name: 'N-DP', description: 'NMOS Differential Pair', color: '#0ea5e9', borderColor: '#22c55e', textColor: '#ffffff', type: 'nmos' },
  { id: 'pmos_cm', name: 'P-CM', description: 'PMOS Current Mirror', color: '#f97316', borderColor: '#ef4444', textColor: '#ffffff', type: 'pmos' },
  { id: 'pmos_dp', name: 'P-DP', description: 'PMOS Differential Pair', color: '#eab308', borderColor: '#ef4444', textColor: '#000000', type: 'pmos' },
];

const PRESET_COLORS = ['#3b82f6', '#ef4444', '#eab308', '#22c55e', '#a855f7', '#f97316', '#06b6d4', '#84cc16', '#ec4899', '#8b5cf6', '#14b8a6', '#f43f5e'];

// Confirmation Modal
const ConfirmModal = ({ isOpen, onClose, onConfirm, title, message, confirmText = 'Delete' }) => {
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4" onClick={onClose}>
      <div className="bg-card p-6 rounded-2xl border border-border max-w-md w-full shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-3 mb-4">
          <div className="p-2.5 rounded-full bg-destructive/10">
            <AlertTriangle className="h-6 w-6 text-destructive" />
          </div>
          <h3 className="text-xl font-bold font-chivo">{title}</h3>
        </div>
        <p className="text-muted-foreground mb-6">{message}</p>
        <div className="flex gap-3">
          <button onClick={onClose} className="flex-1 h-11 rounded-xl bg-secondary font-semibold hover:bg-secondary/80 transition-colors">Cancel</button>
          <button onClick={onConfirm} className="flex-1 h-11 rounded-xl bg-destructive text-destructive-foreground font-bold hover:opacity-90 transition-opacity">{confirmText}</button>
        </div>
      </div>
    </div>
  );
};

// RGB Color Picker
const RGBColorPicker = ({ color, onChange, label }) => {
  const [showPicker, setShowPicker] = useState(false);
  const [rgb, setRgb] = useState({ r: 59, g: 130, b: 246 });
  const [hexInput, setHexInput] = useState(color || '#3b82f6');

  useEffect(() => {
    if (color) {
      const hex = color.replace('#', '');
      if (hex.length === 6) {
        setRgb({
          r: parseInt(hex.substring(0, 2), 16),
          g: parseInt(hex.substring(2, 4), 16),
          b: parseInt(hex.substring(4, 6), 16)
        });
        setHexInput(color);
      }
    }
  }, [color]);

  const rgbToHex = (r, g, b) => '#' + [r, g, b].map(x => x.toString(16).padStart(2, '0')).join('');

  const handleRgbChange = (channel, value) => {
    const newRgb = { ...rgb, [channel]: Math.max(0, Math.min(255, parseInt(value) || 0)) };
    setRgb(newRgb);
    const newHex = rgbToHex(newRgb.r, newRgb.g, newRgb.b);
    setHexInput(newHex);
    onChange(newHex);
  };

  const handleHexInput = (e) => {
    let val = e.target.value;
    setHexInput(val);
    if (val.match(/^#[0-9A-Fa-f]{6}$/)) {
      onChange(val);
    }
  };

  return (
    <div className="relative">
      <label className="block text-xs mb-1.5 font-medium">{label}</label>
      <div className="flex gap-2 items-center">
        <button
          onClick={() => setShowPicker(!showPicker)}
          className="w-9 h-9 rounded-lg border-2 border-border shadow-sm flex-shrink-0 transition-transform hover:scale-105"
          style={{ backgroundColor: color }}
        />
        <div className="grid grid-cols-6 gap-1 flex-1">
          {PRESET_COLORS.map((c, i) => (
            <button
              key={i}
              onClick={() => { onChange(c); setShowPicker(false); }}
              className={`w-5 h-5 rounded border transition-all ${color === c ? 'ring-2 ring-accent scale-110' : 'border-transparent hover:scale-110'}`}
              style={{ backgroundColor: c }}
            />
          ))}
        </div>
      </div>
      {showPicker && (
        <div className="absolute top-full left-0 mt-2 p-4 bg-card border border-border rounded-xl shadow-2xl z-30 w-64">
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm font-semibold">RGB Color</span>
            <button onClick={() => setShowPicker(false)} className="p-1 hover:bg-secondary rounded"><X className="h-4 w-4" /></button>
          </div>
          <div className="space-y-2">
            {[
              { channel: 'r', label: 'R', color: '#ef4444' },
              { channel: 'g', label: 'G', color: '#22c55e' },
              { channel: 'b', label: 'B', color: '#3b82f6' }
            ].map(({ channel, label, color: accentColor }) => (
              <div key={channel} className="flex items-center gap-2">
                <span className="text-xs font-bold w-4" style={{ color: accentColor }}>{label}</span>
                <input type="range" min="0" max="255" value={rgb[channel]} onChange={(e) => handleRgbChange(channel, e.target.value)} className="flex-1 h-1.5 rounded appearance-none cursor-pointer" style={{ accentColor }} />
                <input type="number" min="0" max="255" value={rgb[channel]} onChange={(e) => handleRgbChange(channel, e.target.value)} className="w-12 h-6 px-1 rounded border border-border bg-background text-xs text-center" />
              </div>
            ))}
          </div>
          <div className="mt-3 flex items-center gap-2">
            <div className="w-8 h-8 rounded border border-border" style={{ backgroundColor: rgbToHex(rgb.r, rgb.g, rgb.b) }} />
            <input type="text" value={hexInput} onChange={handleHexInput} className="flex-1 h-7 px-2 rounded border border-border bg-background text-xs font-mono" />
          </div>
        </div>
      )}
    </div>
  );
};

// Beautiful Tooltip Component
const CellTooltip = ({ cell, device, row, col, visible, position }) => {
  if (!visible) return null;
  
  return (
    <div 
      className="fixed z-50 pointer-events-none"
      style={{ left: position.x + 15, top: position.y + 15 }}
    >
      <div className="bg-popover/95 backdrop-blur-md border border-border rounded-xl shadow-2xl p-3 min-w-[180px]">
        <div className="flex items-center gap-2 mb-2">
          <div 
            className="w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold"
            style={{ 
              backgroundColor: device.color || '#6b7280',
              color: device.textColor || '#ffffff',
              border: `2px solid ${device.borderColor || '#4b5563'}`
            }}
          >
            {device.name || '•'}
          </div>
          <div>
            <p className="font-bold text-sm">{device.name || 'Empty'}</p>
            <p className="text-xs text-muted-foreground">{device.description || 'No description'}</p>
          </div>
        </div>
        <div className="flex items-center justify-between text-xs border-t border-border pt-2 mt-2">
          <span className="text-muted-foreground">Position</span>
          <span className="font-mono font-bold">[{row}, {col}]</span>
        </div>
        {device.type && (
          <div className="flex items-center justify-between text-xs mt-1">
            <span className="text-muted-foreground">Type</span>
            <span className={`font-bold ${device.type === 'nmos' ? 'text-green-500' : 'text-red-500'}`}>
              {device.type.toUpperCase()}
            </span>
          </div>
        )}
      </div>
    </div>
  );
};

const Editor = () => {
  const { user, token, refreshUser } = useAuth();
  const { theme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  
  const getInitialState = () => {
    try {
      const saved = localStorage.getItem(EDITOR_STATE_KEY);
      if (saved) return JSON.parse(saved);
    } catch (e) {}
    return null;
  };
  
  const initialState = getInitialState();
  
  const [rows, setRows] = useState(initialState?.rows || 12);
  const [cols, setCols] = useState(initialState?.cols || 12);
  const [cells, setCells] = useState(initialState?.cells || {});
  const [history, setHistory] = useState(initialState?.history || [{}]);
  const [historyIndex, setHistoryIndex] = useState(initialState?.historyIndex || 0);
  const [selectedDevice, setSelectedDevice] = useState('empty');
  const [mode, setMode] = useState('fill');
  const [numberMode, setNumberMode] = useState('none');
  const [devices, setDevices] = useState(initialState?.devices || DEFAULT_DEVICES);
  const [newDeviceName, setNewDeviceName] = useState('');
  const [newDeviceDescription, setNewDeviceDescription] = useState('');
  const [newDeviceColor, setNewDeviceColor] = useState('#3b82f6');
  const [newDeviceBorderColor, setNewDeviceBorderColor] = useState('#22c55e');
  const [newDeviceType, setNewDeviceType] = useState('nmos');
  const [isPainting, setIsPainting] = useState(false);
  const [smartFillActive, setSmartFillActive] = useState(false);
  const [smartFillStart, setSmartFillStart] = useState(null);
  const [smartFillCells, setSmartFillCells] = useState([]);
  const [holdFillActive, setHoldFillActive] = useState(false);
  const [holdFillDirection, setHoldFillDirection] = useState(null);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editingDevice, setEditingDevice] = useState(null);
  const [floorPlanName, setFloorPlanName] = useState(initialState?.floorPlanName || '');
  const [showNameDialog, setShowNameDialog] = useState(false);
  const [saveAsMode, setSaveAsMode] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [loadedFloorPlanId, setLoadedFloorPlanId] = useState(initialState?.loadedFloorPlanId || null);
  const [confirmModal, setConfirmModal] = useState({ isOpen: false, title: '', message: '', onConfirm: null });
  const [lastPinchDistance, setLastPinchDistance] = useState(null);
  const [glassEffect, setGlassEffect] = useState(false);
  const [tooltip, setTooltip] = useState({ visible: false, device: null, row: 0, col: 0, position: { x: 0, y: 0 } });
  const gridRef = useRef(null);
  const gridContainerRef = useRef(null);
  const holdFillTimerRef = useRef(null);
  const currentHoldFillCell = useRef(null);
  const paintDraftRef = useRef(null);
  const paintRafRef = useRef(null);

  // Save state
  useEffect(() => {
    const stateToSave = { rows, cols, cells, history, historyIndex, devices, floorPlanName, loadedFloorPlanId };
    localStorage.setItem(EDITOR_STATE_KEY, JSON.stringify(stateToSave));
  }, [rows, cols, cells, history, historyIndex, devices, floorPlanName, loadedFloorPlanId]);

  useEffect(() => {
    if (!user) { navigate('/login'); return; }
    const hasActiveSubscription = user.subscription_expires && new Date(user.subscription_expires) > new Date();
    if (!hasActiveSubscription) { toast.error('Subscription expired!'); navigate('/subscription'); }
  }, [user, navigate]);

  useEffect(() => {
    if (location.state?.floorplan) {
      const fp = location.state.floorplan;
      setRows(fp.grid_data.rows);
      setCols(fp.grid_data.cols);
      setCells(fp.grid_data.cells);
      setDevices(fp.grid_data.devices || DEFAULT_DEVICES);
      setFloorPlanName(fp.name);
      setLoadedFloorPlanId(fp.id);
      setHistory([fp.grid_data.cells]);
      setHistoryIndex(0);
      toast.success(`Loaded "${fp.name}"`);
    }
  }, [location.state]);

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'f' || e.key === 'F') { e.preventDefault(); fitToScreen(); }
      if ((e.ctrlKey || e.metaKey) && e.key === 'z' && !e.shiftKey) { e.preventDefault(); undo(); }
      if ((e.ctrlKey || e.metaKey) && (e.key === 'y' || (e.key === 'z' && e.shiftKey))) { e.preventDefault(); redo(); }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [historyIndex, history]);

  // Zoom
  useEffect(() => {
    const container = gridContainerRef.current;
    if (!container) return;

    const handleWheel = (e) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        const delta = e.deltaY > 0 ? -0.1 : 0.1;
        setZoom(prev => Math.max(0.2, Math.min(4, prev + delta)));
      }
    };

    const handleTouchStart = (e) => {
      if (e.touches.length === 2) {
        const distance = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
        setLastPinchDistance(distance);
      }
    };

    const handleTouchMove = (e) => {
      if (e.touches.length === 2 && lastPinchDistance) {
        e.preventDefault();
        const distance = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
        const delta = (distance - lastPinchDistance) * 0.01;
        setZoom(prev => Math.max(0.2, Math.min(4, prev + delta)));
        setLastPinchDistance(distance);
      }
    };

    container.addEventListener('wheel', handleWheel, { passive: false });
    container.addEventListener('touchstart', handleTouchStart, { passive: false });
    container.addEventListener('touchmove', handleTouchMove, { passive: false });
    container.addEventListener('touchend', () => setLastPinchDistance(null));

    return () => {
      container.removeEventListener('wheel', handleWheel);
      container.removeEventListener('touchstart', handleTouchStart);
      container.removeEventListener('touchmove', handleTouchMove);
    };
  }, [zoom, lastPinchDistance]);

  const addToHistory = useCallback((newCells) => {
    setHistory(prev => {
      const newHistory = prev.slice(0, historyIndex + 1);
      newHistory.push(JSON.parse(JSON.stringify(newCells)));
      if (newHistory.length > 100) newHistory.shift();
      return newHistory;
    });
    setHistoryIndex(prev => Math.min(prev + 1, 99));
  }, [historyIndex]);

  const undo = () => {
    if (historyIndex > 0) {
      const newIndex = historyIndex - 1;
      setHistoryIndex(newIndex);
      setCells(history[newIndex]);
      toast.success('Undo');
    }
  };

  const redo = () => {
    if (historyIndex < history.length - 1) {
      const newIndex = historyIndex + 1;
      setHistoryIndex(newIndex);
      setCells(history[newIndex]);
      toast.success('Redo');
    }
  };

  const getCellKey = (row, col) => `${row}-${col}`;
  const getCellDevice = (row, col) => cells[getCellKey(row, col)] || 'empty';
  const setCellDevice = (row, col, deviceId) => setCells(prev => ({ ...prev, [getCellKey(row, col)]: deviceId }));

  const schedulePaintRender = useCallback(() => {
    if (paintRafRef.current) return;
    paintRafRef.current = requestAnimationFrame(() => {
      paintRafRef.current = null;
      if (!paintDraftRef.current) return;
      // Snapshot for React state (avoid passing a mutable object reference)
      setCells({ ...paintDraftRef.current });
    });
  }, []);

  const setCellDevicePaint = (row, col, deviceId) => {
    if (!paintDraftRef.current) paintDraftRef.current = { ...cells };
    paintDraftRef.current[getCellKey(row, col)] = deviceId;
    schedulePaintRender();
  };

  const handleSmartFillMove = useCallback((row, col) => {
    if (!smartFillStart) return;
    const startRow = smartFillStart.row;
    const startCol = smartFillStart.col;
    const rowDiff = row - startRow;
    const colDiff = col - startCol;
    
    let direction = null;
    if (Math.abs(rowDiff) > Math.abs(colDiff)) {
      direction = rowDiff > 0 ? 'down' : 'up';
    } else if (Math.abs(colDiff) > 0) {
      direction = colDiff > 0 ? 'right' : 'left';
    }
    
    if (direction) {
      const cellsToFill = [];
      let r = startRow, c = startCol, count = 1;
      cellsToFill.push({ row: r, col: c, num: count });
      
      while ((direction === 'down' && r < row) || (direction === 'up' && r > row) || 
             (direction === 'right' && c < col) || (direction === 'left' && c > col)) {
        if (direction === 'down') r++;
        else if (direction === 'up') r--;
        else if (direction === 'right') c++;
        else if (direction === 'left') c--;
        count++;
        cellsToFill.push({ row: r, col: c, num: count });
      }
      setSmartFillCells(cellsToFill);
    }
  }, [smartFillStart]);

  const startHoldFill = (row, col, direction) => {
    // Clear any existing timer before starting a new hold-fill run
    if (holdFillTimerRef.current) {
      clearTimeout(holdFillTimerRef.current);
      holdFillTimerRef.current = null;
    }

    let currentRow = row;
    let currentCol = col;
    let step = 0;

    // Tunable timing values for smooth, not-too-fast acceleration
    const BASE_INTERVAL = 220; // initial delay in ms
    const MIN_INTERVAL = 70;   // fastest it can go
    const ACCELERATION = 0.4; // how quickly it speeds up

    const scheduleNext = () => {
      // Move one cell in the chosen direction, clamped to grid bounds
      if (direction === 'up') currentRow = Math.max(0, currentRow - 1);
      else if (direction === 'down') currentRow = Math.min(rows - 1, currentRow + 1);
      else if (direction === 'left') currentCol = Math.max(0, currentCol - 1);
      else if (direction === 'right') currentCol = Math.min(cols - 1, currentCol + 1);

      setCellDevice(currentRow, currentCol, selectedDevice);
      currentHoldFillCell.current = { row: currentRow, col: currentCol };
      step += 1;

      // Smooth exponential easing from BASE_INTERVAL down to MIN_INTERVAL
      const t = 1 - Math.exp(-ACCELERATION * step);
      const nextDelay = BASE_INTERVAL - (BASE_INTERVAL - MIN_INTERVAL) * t;

      // Stop at grid bounds
      if (
        (direction === 'up' && currentRow === 0) ||
        (direction === 'down' && currentRow === rows - 1) ||
        (direction === 'left' && currentCol === 0) ||
        (direction === 'right' && currentCol === cols - 1)
      ) {
        if (holdFillTimerRef.current) {
          clearTimeout(holdFillTimerRef.current);
          holdFillTimerRef.current = null;
        }
        return;
      }

      holdFillTimerRef.current = setTimeout(scheduleNext, nextDelay);
    };

    holdFillTimerRef.current = setTimeout(scheduleNext, BASE_INTERVAL);
  };

  const handleMouseDown = (row, col) => {
    if (mode === 'select') return;
    if (mode === 'smartfill') {
      setSmartFillActive(true);
      setSmartFillStart({ row, col });
      setSmartFillCells([{ row, col, num: 1 }]);
    } else if (mode === 'holdfill') {
      setHoldFillActive(true);
      setCellDevice(row, col, selectedDevice);
      currentHoldFillCell.current = { row, col };
    } else {
      setIsPainting(true);
      // Start a draft for fast painting (avoid setState per cell)
      paintDraftRef.current = { ...cells };
      const currentDevice = getCellDevice(row, col);
      setCellDevicePaint(row, col, currentDevice === selectedDevice ? 'empty' : selectedDevice);
    }
  };

  const handleMouseUp = () => {
    if (mode === 'smartfill' && smartFillActive && smartFillCells.length > 0) {
      const newCells = { ...cells };
      smartFillCells.forEach(({ row, col }) => { newCells[getCellKey(row, col)] = selectedDevice; });
      setCells(newCells);
      addToHistory(newCells);
    } else if (mode === 'holdfill' && holdFillActive) {
      if (holdFillTimerRef.current) {
        clearTimeout(holdFillTimerRef.current);
        holdFillTimerRef.current = null;
      }
      addToHistory(cells);
    } else if (isPainting) {
      // Commit final painted snapshot
      const finalCells = paintDraftRef.current ? { ...paintDraftRef.current } : cells;
      setCells(finalCells);
      addToHistory(finalCells);
    }
    setIsPainting(false);
    setSmartFillActive(false);
    setSmartFillStart(null);
    setSmartFillCells([]);
    setHoldFillActive(false);
    setHoldFillDirection(null);
    currentHoldFillCell.current = null;
    paintDraftRef.current = null;
    if (paintRafRef.current) {
      cancelAnimationFrame(paintRafRef.current);
      paintRafRef.current = null;
    }
  };

  const handleMouseEnter = (row, col) => {
    if (mode === 'fill' && isPainting) {
      setCellDevicePaint(row, col, selectedDevice);
    } else if (mode === 'smartfill' && smartFillActive) {
      handleSmartFillMove(row, col);
    } else if (mode === 'holdfill' && holdFillActive && currentHoldFillCell.current) {
      const prev = currentHoldFillCell.current;
      const rowDiff = row - prev.row, colDiff = col - prev.col;
      let direction = null;
      if (Math.abs(rowDiff) > Math.abs(colDiff)) direction = rowDiff > 0 ? 'down' : 'up';
      else if (Math.abs(colDiff) > 0) direction = colDiff > 0 ? 'right' : 'left';
      
      if (direction && direction !== holdFillDirection) {
        setHoldFillDirection(direction);
        // When direction changes, restart the exponential timer from this cell
        if (holdFillTimerRef.current) {
          clearTimeout(holdFillTimerRef.current);
          holdFillTimerRef.current = null;
        }
        startHoldFill(prev.row, prev.col, direction);
      }
    }
  };

  const handleCellHover = (e, row, col, device) => {
    // Only show rich hover tooltip in view mode to keep editing fast
    if (mode !== 'select') return;
    setTooltip({
      visible: true,
      device,
      row,
      col,
      position: { x: e.clientX, y: e.clientY },
    });
  };

  const handleRowsChange = (e) => {
    const value = e.target.value;
    if (value === '') setRows('');
    else { const num = parseInt(value); if (!isNaN(num) && num >= 0) setRows(num); }
  };

  const handleColsChange = (e) => {
    const value = e.target.value;
    if (value === '') setCols('');
    else { const num = parseInt(value); if (!isNaN(num) && num >= 0) setCols(num); }
  };

  const createGrid = () => {
    const r = rows || 12, c = cols || 12;
    setRows(r); setCols(c);
    setCells({});
    addToHistory({});
    setLoadedFloorPlanId(null);
    setFloorPlanName('');
    toast.success(`Created ${r}×${c} grid`);
  };

  const resetGrid = () => {
    setConfirmModal({
      isOpen: true, title: 'Clear Grid',
      message: 'Clear all cells? This can be undone with Ctrl+Z.',
      onConfirm: () => { setCells({}); addToHistory({}); toast.success('Grid cleared'); setConfirmModal({ isOpen: false }); }
    });
  };

  const restoreDefault = () => {
    setConfirmModal({
      isOpen: true, title: 'Restore Default Devices',
      message: 'Reset device palette to defaults? Custom devices will be removed.',
      onConfirm: () => {
        setDevices(DEFAULT_DEVICES);
        const validIds = new Set(['empty', 'dummy', 'vdd', 'vss', ...DEFAULT_DEVICES.map(d => d.id)]);
        const newCells = {};
        Object.keys(cells).forEach(key => { if (validIds.has(cells[key])) newCells[key] = cells[key]; });
        setCells(newCells); addToHistory(newCells);
        toast.success('Restored defaults'); setConfirmModal({ isOpen: false });
      }
    });
  };

  const addDevice = () => {
    if (newDeviceName.trim()) {
      const borderColor = newDeviceType === 'nmos' ? '#22c55e' : '#ef4444';
      const deviceId = `device-${Date.now()}`;
      setDevices([...devices, { 
        id: deviceId, name: newDeviceName.trim(), 
        description: newDeviceDescription.trim() || `Custom ${newDeviceType.toUpperCase()}`,
        color: newDeviceColor, borderColor: newDeviceBorderColor || borderColor, 
        textColor: '#ffffff', type: newDeviceType 
      }]);
      setNewDeviceName(''); setNewDeviceDescription('');
      toast.success(`Added "${newDeviceName.trim()}"`);
    }
  };

  const deleteDevice = (deviceId) => {
    const device = devices.find(d => d.id === deviceId);
    if (!device) return;
    setConfirmModal({
      isOpen: true, title: 'Delete Device',
      message: `Delete "${device.name}" (${device.description})? All cells using it become empty.`,
      onConfirm: () => {
        setDevices(devices.filter(d => d.id !== deviceId));
        const newCells = {};
        Object.keys(cells).forEach(key => { if (cells[key] !== deviceId) newCells[key] = cells[key]; });
        setCells(newCells); addToHistory(newCells);
        if (selectedDevice === deviceId) setSelectedDevice('empty');
        toast.success(`Deleted "${device.name}"`); setConfirmModal({ isOpen: false });
      }
    });
  };

  const updateDevice = (deviceId, updates) => {
    setDevices(devices.map(d => d.id === deviceId ? { ...d, ...updates } : d));
    setEditingDevice(null);
    toast.success('Device updated');
  };

  const saveFloorPlan = (asNew = false) => {
    if (!user) { navigate('/login'); return; }
    if (loadedFloorPlanId && !asNew && floorPlanName.trim()) confirmSave();
    else { setSaveAsMode(asNew); setShowNameDialog(true); }
  };

  const confirmSave = async () => {
    if (showNameDialog && !floorPlanName.trim()) { toast.error('Enter a name'); return; }
    setSaving(true); setShowNameDialog(false);
    try {
      const canvas = await html2canvas(gridRef.current, { backgroundColor: theme === 'dark' ? '#0f172a' : '#ffffff', scale: 3 });
      const thumbnail = canvas.toDataURL('image/png');
      const gridData = { rows, cols, cells, devices };
      if (loadedFloorPlanId && !saveAsMode) {
        await axios.put(`${API}/floorplans/${loadedFloorPlanId}`, { name: floorPlanName, grid_data: gridData, thumbnail }, { headers: { Authorization: `Bearer ${token}` } });
        toast.success('Floor plan updated!');
      } else {
        const response = await axios.post(`${API}/floorplans`, { name: floorPlanName, grid_data: gridData, thumbnail }, { headers: { Authorization: `Bearer ${token}` } });
        setLoadedFloorPlanId(response.data.id);
        toast.success('Floor plan saved!');
      }
      await refreshUser();
    } catch (error) { toast.error('Failed to save'); }
    finally { setSaving(false); setSaveAsMode(false); }
  };

  const exportJSON = () => {
    const data = { rows, cols, cells, devices };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `${floorPlanName || 'floorplan'}-${Date.now()}.json`;
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast.success('Downloaded JSON');
  };

  const exportPNG = async () => {
    try {
      const canvas = await html2canvas(gridRef.current, { scale: 4, backgroundColor: theme === 'dark' ? '#0f172a' : '#ffffff' });
      canvas.toBlob((blob) => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url; a.download = `${floorPlanName || 'floorplan'}-${Date.now()}.png`;
        document.body.appendChild(a); a.click(); document.body.removeChild(a);
        URL.revokeObjectURL(url);
        toast.success('Downloaded high-quality PNG');
      }, 'image/png', 1.0);
    } catch (error) { toast.error('Failed to export PNG'); }
  };

  const exportPDF = async () => {
    try {
      const canvas = await html2canvas(gridRef.current, { scale: 4, backgroundColor: theme === 'dark' ? '#0f172a' : '#ffffff' });
      const imgData = canvas.toDataURL('image/png', 1.0);
      const pdf = new jsPDF({ orientation: canvas.width > canvas.height ? 'landscape' : 'portrait', unit: 'px', format: [canvas.width, canvas.height] });
      pdf.addImage(imgData, 'PNG', 0, 0, canvas.width, canvas.height, '', 'FAST');
      pdf.save(`${floorPlanName || 'floorplan'}-${Date.now()}.pdf`);
      toast.success('Downloaded high-quality PDF');
    } catch (error) { toast.error('Failed to export PDF'); }
  };

  const fitToScreen = () => {
    if (!gridContainerRef.current) return;
    const container = gridContainerRef.current;
    // Use most of the visible container area for fit; leave a small margin so we avoid vertical scrollbars.
    const containerWidth = container.clientWidth;
    const containerHeight = Math.max(0, container.clientHeight - 48);

    // Fixed "design" sizes (match render logic). We scale these with zoom, so solving
    // for zoom ensures the entire grid is visible without scrolling.
    const effectiveRows = rows || 12;
    const effectiveCols = cols || 12;
    const total = effectiveRows * effectiveCols;

    const baseCellSizeFit = total > 5000 ? 30 : 50;
    const baseGap = total > 5000 ? 1 : 3;
    const baseGridPadding = total > 5000 ? 0 : 12;

    const gridWidthUnits =
      effectiveCols * baseCellSizeFit +
      Math.max(effectiveCols - 1, 0) * baseGap +
      baseGridPadding * 2;
    const gridHeightUnits =
      effectiveRows * baseCellSizeFit +
      Math.max(effectiveRows - 1, 0) * baseGap +
      baseGridPadding * 2;

    const zoomX = containerWidth / gridWidthUnits;
    const zoomY = containerHeight / gridHeightUnits;
    const targetZoom = Math.min(zoomX, zoomY, 2);

    // Allow very small zoom so even huge grids (e.g. 120×120) can fit
    setZoom(Math.max(0.01, targetZoom));
    toast.success('Fitted to screen');
  };

  const allCells = useMemo(() => [...SPECIAL_CELLS, ...devices], [devices]);
  const deviceMap = useMemo(() => {
    const map = {};
    for (const d of allCells) map[d.id] = d;
    return map;
  }, [allCells]);
  const smartFillMap = useMemo(() => {
    const map = {};
    for (const c of smartFillCells) map[`${c.row}-${c.col}`] = c.num;
    return map;
  }, [smartFillCells]);

  const gridRows = rows || 12;
  const gridCols = cols || 12;
  const isViewMode = mode === 'select';
  const totalCells = gridRows * gridCols;
  const isLargeGrid = totalCells > 1000;
  const isHugeGrid = totalCells > 5000;
  const smartFillCount = mode === 'smartfill' && smartFillActive ? smartFillCells.length : 0;

  // Base sizes that scale with zoom; we shrink base cell size slightly for huge grids
  const baseCellSize = isHugeGrid ? 30 : 50;
  const cellSize = baseCellSize * zoom;
  const baseGap = isHugeGrid ? 1 : 3;
  const baseGridPadding = isHugeGrid ? 0 : 12;
  const gapSize = baseGap * zoom;
  const gridPadding = baseGridPadding * zoom;
  const isDark = theme === 'dark';

  // Theme-aware colors
  const emptyCellBg = isDark ? '#1e293b' : '#f1f5f9';
  const emptyCellBorder = isDark ? '#475569' : '#cbd5e1';
  const emptyCellDot = isDark ? '#64748b' : '#94a3b8';
  const gridBg = isDark ? '#0f172a' : '#e2e8f0';

  return (
    <div className="h-[calc(100vh-4rem)] flex overflow-hidden">
      {/* Sidebar */}
      {sidebarOpen && (
        <div className="w-64 sm:w-72 md:w-80 border-r border-border bg-card overflow-y-auto flex-shrink-0">
          <div className="p-3 sm:p-4 space-y-4">
            {/* Grid Size */}
            <div>
              <h3 className="text-xs font-bold font-chivo mb-2 uppercase tracking-wider text-muted-foreground">Grid Size</h3>
              <div className="flex gap-2 mb-2">
                <div className="flex-1">
                  <label className="block text-xs mb-1">Rows</label>
                  <input type="number" value={rows} onChange={handleRowsChange} className="w-full h-9 px-3 rounded-lg border border-border bg-secondary text-sm font-mono" min="1" />
                </div>
                <div className="flex-1">
                  <label className="block text-xs mb-1">Cols</label>
                  <input type="number" value={cols} onChange={handleColsChange} className="w-full h-9 px-3 rounded-lg border border-border bg-secondary text-sm font-mono" min="1" />
                </div>
              </div>
              <button onClick={createGrid} className="w-full h-9 rounded-xl bg-accent text-accent-foreground font-semibold hover:opacity-90 text-sm flex items-center justify-center gap-2">
                <Grid3x3 className="h-4 w-4" />New Grid
              </button>
            </div>
            
            {/* Glass Effect Toggle */}
            <div className="flex items-center justify-between p-3 rounded-xl bg-secondary/50">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-accent" />
                <span className="text-sm font-medium">Glass Effect</span>
              </div>
              <button 
                onClick={() => setGlassEffect(!glassEffect)}
                className={`w-12 h-6 rounded-full transition-colors ${glassEffect ? 'bg-accent' : 'bg-border'}`}
              >
                <div className={`w-5 h-5 rounded-full bg-white shadow-sm transform transition-transform ${glassEffect ? 'translate-x-6' : 'translate-x-0.5'}`} />
              </button>
            </div>
            
            {/* Special Cells */}
            <div>
              <h3 className="text-xs font-bold font-chivo mb-2 uppercase tracking-wider text-muted-foreground">Special Cells</h3>
              <div className="grid grid-cols-2 gap-2">
                {SPECIAL_CELLS.map((cell) => (
                  <button 
                    key={cell.id} 
                    onClick={() => setSelectedDevice(cell.id)} 
                    className={`p-2.5 rounded-xl border-2 transition-all text-xs font-semibold flex items-center justify-center ${selectedDevice === cell.id ? 'ring-2 ring-accent ring-offset-2 ring-offset-background scale-105' : 'hover:scale-102'}`} 
                    style={{ 
                      background: cell.id === 'empty' ? emptyCellBg : cell.color, 
                      borderColor: cell.id === 'empty' ? emptyCellBorder : cell.borderColor, 
                      color: cell.id === 'empty' ? 'inherit' : cell.textColor 
                    }} 
                    title={cell.description}
                  >
                    {cell.id === 'empty' ? <span className="w-3 h-3 rounded-full" style={{ background: emptyCellDot }}></span> : cell.name}
                  </button>
                ))}
              </div>
            </div>
            
            {/* Devices in Grid */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-xs font-bold font-chivo uppercase tracking-wider text-muted-foreground">Devices in Grid</h3>
                <button onClick={restoreDefault} className="text-xs text-accent hover:underline flex items-center gap-1">
                  <RefreshCw className="h-3 w-3" />Reset
                </button>
              </div>
              <div className="space-y-1.5">
                {devices.map((device) => (
                  <div key={device.id} className="flex items-center gap-1.5">
                    <button 
                      onClick={() => setSelectedDevice(device.id)} 
                      className={`flex-1 p-2 rounded-xl transition-all text-xs font-bold flex flex-col items-center ${selectedDevice === device.id ? 'ring-2 ring-accent ring-offset-1 ring-offset-background scale-105' : 'hover:scale-102'}`} 
                      style={{ background: device.color, color: device.textColor, border: `3px solid ${device.borderColor}` }} 
                      title={`${device.name} - ${device.description}`}
                    >
                      <span>{device.name}</span>
                      <span className="text-[10px] opacity-80 truncate w-full">{device.description}</span>
                    </button>
                    <button onClick={() => setEditingDevice({ ...device })} className="p-2 rounded-xl border border-border hover:bg-accent/10 transition-colors" title="Edit">
                      <Palette className="h-3.5 w-3.5" />
                    </button>
                    <button onClick={() => deleteDevice(device.id)} className="p-2 rounded-xl border border-destructive/30 text-destructive hover:bg-destructive/10 transition-colors" title="Delete">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
            
            {/* Add Device */}
            <div className="rounded-xl border border-border bg-secondary/30 p-3">
              <h3 className="text-xs font-bold font-chivo mb-2 uppercase tracking-wider text-muted-foreground">Add New Device</h3>
              <input type="text" value={newDeviceName} onChange={(e) => setNewDeviceName(e.target.value)} placeholder="Name (e.g., M5)" className="w-full h-8 px-3 rounded-lg border border-border bg-background text-sm mb-2" />
              <input type="text" value={newDeviceDescription} onChange={(e) => setNewDeviceDescription(e.target.value)} placeholder="Description (e.g., Current Mirror)" className="w-full h-8 px-3 rounded-lg border border-border bg-background text-sm mb-2" />
              <div className="mb-2">
                <label className="block text-xs mb-1 font-medium">Type</label>
                <div className="flex gap-2">
                  <button onClick={() => { setNewDeviceType('nmos'); setNewDeviceBorderColor('#22c55e'); }} className={`flex-1 px-3 py-2 rounded-lg text-xs font-semibold transition-all ${newDeviceType === 'nmos' ? 'bg-green-500 text-white' : 'bg-secondary hover:bg-secondary/80'}`}>NMOS</button>
                  <button onClick={() => { setNewDeviceType('pmos'); setNewDeviceBorderColor('#ef4444'); }} className={`flex-1 px-3 py-2 rounded-lg text-xs font-semibold transition-all ${newDeviceType === 'pmos' ? 'bg-red-500 text-white' : 'bg-secondary hover:bg-secondary/80'}`}>PMOS</button>
                </div>
              </div>
              <RGBColorPicker color={newDeviceColor} onChange={setNewDeviceColor} label="Fill Color" />
              <div className="mt-2">
                <RGBColorPicker color={newDeviceBorderColor} onChange={setNewDeviceBorderColor} label="Border Color" />
              </div>
              <button onClick={addDevice} disabled={!newDeviceName.trim()} className="w-full h-9 rounded-lg bg-accent text-accent-foreground font-semibold hover:opacity-90 text-sm mt-3 disabled:opacity-50">+ Add Device</button>
            </div>
            
            {/* Numbering */}
            <div>
              <h3 className="text-xs font-bold font-chivo mb-2 uppercase tracking-wider text-muted-foreground">Cell Numbering</h3>
              <div className="flex gap-1.5">
                <button onClick={() => setNumberMode('none')} className={`flex-1 px-2 py-2 rounded-lg text-xs font-semibold transition-all ${numberMode === 'none' ? 'bg-accent text-accent-foreground' : 'bg-secondary hover:bg-secondary/80'}`}>Off</button>
                <button onClick={() => setNumberMode('sequential')} className={`flex-1 px-2 py-2 rounded-lg text-xs font-semibold transition-all ${numberMode === 'sequential' ? 'bg-accent text-accent-foreground' : 'bg-secondary hover:bg-secondary/80'}`}>1,2,3</button>
                <button onClick={() => setNumberMode('rowcol')} className={`flex-1 px-2 py-2 rounded-lg text-xs font-semibold transition-all ${numberMode === 'rowcol' ? 'bg-accent text-accent-foreground' : 'bg-secondary hover:bg-secondary/80'}`}>R,C</button>
              </div>
            </div>
            
            <button onClick={resetGrid} className="w-full h-9 rounded-xl bg-destructive/10 text-destructive font-semibold hover:bg-destructive/20 text-sm flex items-center justify-center gap-2">
              <Trash2 className="h-4 w-4" />Clear Grid
            </button>
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col overflow-hidden min-w-0">
        {/* Toolbar */}
        <div className="border-b border-border bg-card px-2 md:px-4 py-2 flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2 sm:gap-3">
            <button onClick={() => setSidebarOpen(!sidebarOpen)} className="p-2 rounded-xl hover:bg-accent/10">
              {sidebarOpen ? <ChevronLeft className="h-5 w-5" /> : <ChevronRight className="h-5 w-5" />}
            </button>
            <div className="flex items-center gap-0.5">
              <button onClick={undo} disabled={historyIndex === 0} className="p-2 rounded-xl hover:bg-secondary disabled:opacity-30" title="Undo (Ctrl+Z)"><Undo className="h-4 w-4" /></button>
              <button onClick={redo} disabled={historyIndex === history.length - 1} className="p-2 rounded-xl hover:bg-secondary disabled:opacity-30" title="Redo (Ctrl+Y)"><Redo className="h-4 w-4" /></button>
            </div>
            <div className="flex gap-0.5 bg-secondary/50 rounded-xl p-0.5">
              <button onClick={() => setMode('fill')} className={`p-1.5 sm:p-2 rounded-lg text-xs font-semibold flex items-center gap-1 ${mode === 'fill' ? 'bg-accent text-accent-foreground shadow' : 'hover:bg-background/50'}`} title="Fill mode"><Pointer className="h-4 w-4" /><span className="hidden sm:inline">Fill</span></button>
              <button onClick={() => setMode('smartfill')} className={`p-1.5 sm:p-2 rounded-lg text-xs font-semibold flex items-center gap-1 ${mode === 'smartfill' ? 'bg-accent text-accent-foreground shadow' : 'hover:bg-background/50'}`} title="Smart fill"><MousePointerClick className="h-4 w-4" /><span className="hidden sm:inline">Smart</span></button>
              <button onClick={() => setMode('holdfill')} className={`p-1.5 sm:p-2 rounded-lg text-xs font-semibold flex items-center gap-1 ${mode === 'holdfill' ? 'bg-accent text-accent-foreground shadow' : 'hover:bg-background/50'}`} title="Hold fill"><GripVertical className="h-4 w-4" /><span className="hidden sm:inline">Hold</span></button>
              <button onClick={() => setMode('select')} className={`p-1.5 sm:p-2 rounded-lg text-xs font-semibold flex items-center gap-1 ${mode === 'select' ? 'bg-accent text-accent-foreground shadow' : 'hover:bg-background/50'}`} title="View mode"><Hand className="h-4 w-4" /><span className="hidden sm:inline">View</span></button>
            </div>
            {smartFillCount > 0 && (
              <div className="hidden sm:flex items-center gap-2 px-2 py-1 rounded-xl bg-secondary/70 border border-border">
                <span className="text-xs text-muted-foreground uppercase tracking-wide font-semibold">
                  Smart cells
                </span>
                <span className="text-sm font-mono font-bold px-2 py-0.5 rounded-lg bg-background">
                  {smartFillCount}
                </span>
              </div>
            )}
          </div>
          
          <div className="flex items-center gap-1">
            <div className="hidden md:flex items-center gap-0.5 mr-2">
              <button onClick={() => setZoom(prev => Math.max(prev - 0.2, 0.2))} className="p-2 rounded-xl hover:bg-secondary" title="Zoom out"><ZoomOut className="h-4 w-4" /></button>
              <span className="text-xs font-mono font-bold px-1.5 min-w-[2.5rem] text-center">{Math.round(zoom * 100)}%</span>
              <button onClick={() => setZoom(prev => Math.min(prev + 0.2, 4))} className="p-2 rounded-xl hover:bg-secondary" title="Zoom in"><ZoomIn className="h-4 w-4" /></button>
              <button onClick={fitToScreen} className="p-2 rounded-xl hover:bg-secondary" title="Fit (F)"><Maximize className="h-4 w-4" /></button>
            </div>
            <button onClick={() => saveFloorPlan(false)} disabled={saving} className="px-2 sm:px-3 py-2 rounded-xl bg-accent text-accent-foreground font-bold hover:opacity-90 disabled:opacity-50 flex items-center gap-1.5 text-xs sm:text-sm"><Save className="h-4 w-4" /><span className="hidden sm:inline">Save</span></button>
            <button onClick={() => saveFloorPlan(true)} disabled={saving} className="p-2 rounded-xl bg-secondary hover:bg-secondary/80" title="Save As"><Save className="h-4 w-4" /></button>
            <button onClick={exportJSON} className="p-2 rounded-xl bg-blue-600 text-white hover:bg-blue-700" title="JSON"><FileJson className="h-4 w-4" /></button>
            <button onClick={exportPNG} className="p-2 rounded-xl bg-green-600 text-white hover:bg-green-700" title="PNG (High Quality)"><FileImage className="h-4 w-4" /></button>
            <button onClick={exportPDF} className="p-2 rounded-xl bg-red-600 text-white hover:bg-red-700" title="PDF (High Quality)"><FileText className="h-4 w-4" /></button>
          </div>
        </div>

        {/* Grid Container */}
        <div ref={gridContainerRef} className="flex-1 overflow-auto p-4 md:p-6 relative" style={{ background: gridBg, touchAction: 'none' }}>
          <div className="flex items-center justify-center min-h-full">
            <div 
              ref={gridRef} 
              className="rounded-xl"
              style={{
                display: 'grid',
                gridTemplateColumns: `repeat(${gridCols}, ${cellSize}px)`,
                gridTemplateRows: `repeat(${gridRows}, ${cellSize}px)`,
                gap: `${gapSize}px`,
                padding: `${gridPadding}px`,
                userSelect: 'none',
                background: gridBg
              }} 
              onMouseLeave={() => {
                handleMouseUp();
                setTooltip(prev => ({ ...prev, visible: false }));
              }}
            >
              {Array.from({ length: gridRows * gridCols }, (_, index) => {
                const rowIndex = Math.floor(index / gridCols);
                const colIndex = index % gridCols;
                const deviceId = getCellDevice(rowIndex, colIndex);
                const device = deviceMap[deviceId] || deviceMap.empty || allCells[0];
                const smartNum = smartFillMap[`${rowIndex}-${colIndex}`];
                const isSmartFill = smartNum !== undefined;
                const isEmptyCell = deviceId === 'empty';
                const cellKey = getCellKey(rowIndex, colIndex);
                
                let displayContent = null;
                const minFontPx = 8;
                const baseTextSize = cellSize * 0.22;
                const textSize = Math.max(minFontPx, baseTextSize);
                const smartTextSize = Math.max(minFontPx + 2, cellSize * 0.26);
                const isVeryZoomedOut = zoom < 0.25;
                const isMediumZoom = zoom >= 0.25 && zoom < 0.7;
                const isZoomedIn = zoom >= 0.7;

                // Smart-fill numbers are always important, but we keep them smaller when zoomed out
                if (isSmartFill) {
                  displayContent = (
                    <span className="font-bold text-accent" style={{ fontSize: `${smartTextSize}px` }}>
                      {smartNum}
                    </span>
                  );
                } else if (!isVeryZoomedOut && numberMode === 'sequential' && isZoomedIn) {
                  // Show sequential numbering only when reasonably zoomed in
                  displayContent = (
                    <span style={{ fontSize: `${textSize}px` }}>
                      {rowIndex * gridCols + colIndex + 1}
                    </span>
                  );
                } else if (!isVeryZoomedOut && numberMode === 'rowcol' && isZoomedIn) {
                  // Show row,col indices only when zoomed in
                  displayContent = (
                    <span style={{ fontSize: `${textSize}px` }}>
                      {rowIndex},{colIndex}
                    </span>
                  );
                } else if (!isEmptyCell && device.name) {
                  // For device labels, adapt content to zoom level:
                  // - zoomed in: full text
                  // - medium zoom: first character
                  // - very zoomed out: no text, just color
                  const label =
                    isZoomedIn
                      ? device.name
                      : isMediumZoom
                        ? device.name.charAt(0)
                        : '';

                  if (label) {
                    displayContent = (
                      <span className="font-bold leading-tight text-center" style={{ fontSize: `${textSize}px` }}>
                        {label}
                      </span>
                    );
                  }
                }

                const glassStyles = glassEffect && !isHugeGrid ? {
                  backdropFilter: 'blur(8px)',
                  background: isEmptyCell 
                    ? `linear-gradient(135deg, ${emptyCellBg}80 0%, ${emptyCellBg}40 100%)` 
                    : `linear-gradient(135deg, ${device.color}e6 0%, ${device.color}99 100%)`,
                  boxShadow: isEmptyCell 
                    ? 'inset 0 1px 1px rgba(255,255,255,0.1), 0 1px 2px rgba(0,0,0,0.1)' 
                    : 'inset 0 1px 1px rgba(255,255,255,0.3), 0 2px 4px rgba(0,0,0,0.2)',
                } : {};

                // No hover animation when editing; only in view mode, and disabled for very large grids
                const hoverClass = isViewMode && !isLargeGrid ? 'hover:scale-105' : '';
                const transitionClass = isViewMode && !isHugeGrid ? 'transition-transform' : '';

                return (
                  <div 
                    key={cellKey} 
                    onMouseDown={() => handleMouseDown(rowIndex, colIndex)} 
                    onMouseEnter={() => handleMouseEnter(rowIndex, colIndex)} 
                    onMouseUp={handleMouseUp}
                    onMouseMove={isViewMode ? (e) => handleCellHover(e, rowIndex, colIndex, device) : undefined}
                    onMouseLeave={isViewMode ? () => setTooltip(prev => ({ ...prev, visible: false })) : undefined}
                    className={`cursor-pointer ${transitionClass} flex items-center justify-center font-mono relative ${hoverClass} ${isSmartFill ? 'ring-2 ring-accent ring-inset' : ''}`} 
                    style={{ 
                      boxSizing: 'border-box',
                      background: isEmptyCell ? emptyCellBg : device.color, 
                      color: isEmptyCell ? emptyCellDot : device.textColor, 
                      borderRadius: `${10 * zoom}px`, 
                      border: `${3 * zoom}px solid ${isEmptyCell ? emptyCellBorder : device.borderColor}`,
                      ...glassStyles
                    }} 
                  >
                    {isEmptyCell && !displayContent && (
                      <span
                        className="rounded-full"
                        style={{
                          width: `${Math.max(6, cellSize * 0.25)}px`,
                          height: `${Math.max(6, cellSize * 0.25)}px`,
                          background: emptyCellDot,
                          border: `${2 * zoom}px solid ${emptyCellDot}`,
                          boxSizing: 'border-box',
                        }}
                      />
                    )}
                    {displayContent}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="border-t border-border bg-card px-4 py-2 flex items-center justify-between">
          <div className="text-xs text-muted-foreground truncate">Grid: {gridRows}×{gridCols} | Zoom: Ctrl+Scroll | Fit: F</div>
          <div className="md:hidden flex items-center gap-1">
            <button onClick={() => setZoom(prev => Math.max(prev - 0.2, 0.2))} className="p-1.5 rounded-lg hover:bg-secondary"><ZoomOut className="h-4 w-4" /></button>
            <span className="text-xs font-mono px-1">{Math.round(zoom * 100)}%</span>
            <button onClick={() => setZoom(prev => Math.min(prev + 0.2, 4))} className="p-1.5 rounded-lg hover:bg-secondary"><ZoomIn className="h-4 w-4" /></button>
            <button onClick={fitToScreen} className="p-1.5 rounded-lg bg-accent text-accent-foreground"><Maximize className="h-4 w-4" /></button>
          </div>
        </div>
      </div>

      {/* Beautiful Tooltip - only visible in view mode */}
      <CellTooltip {...tooltip} visible={tooltip.visible && isViewMode} />

      {/* Dialogs */}
      {showNameDialog && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4" onClick={() => setShowNameDialog(false)}>
          <div className="bg-card p-6 rounded-2xl border border-border max-w-md w-full shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-xl font-bold font-chivo mb-4">Save Floor Plan</h3>
            <input type="text" value={floorPlanName} onChange={(e) => setFloorPlanName(e.target.value)} placeholder="Enter floor plan name" className="w-full h-12 px-4 rounded-xl border-2 border-border bg-background focus:ring-2 focus:ring-accent/50 focus:border-accent outline-none mb-4" autoFocus />
            <div className="flex gap-3">
              <button onClick={() => setShowNameDialog(false)} className="flex-1 h-11 rounded-xl bg-secondary font-semibold hover:bg-secondary/80">Cancel</button>
              <button onClick={confirmSave} disabled={!floorPlanName.trim()} className="flex-1 h-11 rounded-xl bg-accent text-accent-foreground font-bold hover:opacity-90 disabled:opacity-50">Save</button>
            </div>
          </div>
        </div>
      )}

      {editingDevice && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4" onClick={() => setEditingDevice(null)}>
          <div className="bg-card p-6 rounded-2xl border border-border max-w-md w-full shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-xl font-bold font-chivo mb-4">Edit Device</h3>
            <div className="space-y-3">
              <div>
                <label className="block text-sm font-semibold mb-1">Name</label>
                <input type="text" value={editingDevice.name} onChange={(e) => setEditingDevice({ ...editingDevice, name: e.target.value })} className="w-full h-10 px-4 rounded-xl border-2 border-border bg-background outline-none" />
              </div>
              <div>
                <label className="block text-sm font-semibold mb-1">Description</label>
                <input type="text" value={editingDevice.description || ''} onChange={(e) => setEditingDevice({ ...editingDevice, description: e.target.value })} placeholder="e.g., Current Mirror, Differential Pair" className="w-full h-10 px-4 rounded-xl border-2 border-border bg-background outline-none" />
              </div>
              <RGBColorPicker color={editingDevice.color} onChange={(color) => setEditingDevice({ ...editingDevice, color })} label="Fill Color" />
              <RGBColorPicker color={editingDevice.borderColor} onChange={(color) => setEditingDevice({ ...editingDevice, borderColor: color })} label="Border Color" />
              <div className="flex gap-3 pt-2">
                <button onClick={() => setEditingDevice(null)} className="flex-1 h-11 rounded-xl bg-secondary font-semibold hover:bg-secondary/80">Cancel</button>
                <button onClick={() => updateDevice(editingDevice.id, { name: editingDevice.name, description: editingDevice.description, color: editingDevice.color, borderColor: editingDevice.borderColor })} className="flex-1 h-11 rounded-xl bg-accent text-accent-foreground font-bold hover:opacity-90">Update</button>
              </div>
            </div>
          </div>
        </div>
      )}

      <ConfirmModal isOpen={confirmModal.isOpen} onClose={() => setConfirmModal({ isOpen: false })} onConfirm={confirmModal.onConfirm} title={confirmModal.title} message={confirmModal.message} />
    </div>
  );
};

export default Editor;
