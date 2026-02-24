import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Grid3x3, MousePointer, Palette, Save, Download, ArrowLeft } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const Instructions = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const instructions = [
    {
      icon: <Grid3x3 className="h-8 w-8" />,
      title: 'Create Grid',
      description: 'Set your desired rows and columns in the sidebar, then click "Create Grid" to generate your canvas.'
    },
    {
      icon: <Palette className="h-8 w-8" />,
      title: 'Select Device/Cell',
      description: 'Choose from Special Cells (Empty, Dummy, VDD, VSS) or Device Palette (M1-M4). You can add custom devices with your own colors.'
    },
    {
      icon: <MousePointer className="h-8 w-8" />,
      title: 'Paint Cells',
      description: 'Click on any cell to paint it with the selected device. Click again on a painted cell to clear it back to Empty.'
    },
    {
      icon: <MousePointer className="h-8 w-8" />,
      title: 'Smart Fill (Click & Hold)',
      description: 'Click and hold on a cell, then drag in any direction (up, down, left, right). Cells will automatically fill in that direction with smooth animation.'
    },
    {
      icon: <Save className="h-8 w-8" />,
      title: 'Save Floor Plan',
      description: 'Click "Save" button, enter a name for your floor plan. Requires active subscription. Saved plans appear in History.'
    },
    {
      icon: <Download className="h-8 w-8" />,
      title: 'Export Options',
      description: 'Export your floor plan in JSON (data), PNG (image), or PDF (document) format. Export is free and doesn\'t require subscription.'
    },
  ];

  const shortcuts = [
    { key: 'F', description: 'Fit grid to screen (zoom to fit entire grid)' },
    { key: 'Click + Drag', description: 'Paint multiple cells at once' },
    { key: 'Click + Hold + Move', description: 'Smart directional fill' },
  ];

  return (
    <div className="min-h-[calc(100vh-4rem)] py-12 px-4">
      <div className="max-w-6xl mx-auto">
        <button
          onClick={() => navigate(-1)}
          className="flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors mb-6"
        >
          <ArrowLeft className="h-5 w-5" />
          Back
        </button>

        <div className="mb-12">
          <h1 className="text-4xl md:text-5xl font-black font-chivo mb-4">How to Use Make FloorPlan</h1>
          <p className="text-lg text-muted-foreground">Step-by-step guide to creating professional floor plans</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-12">
          {instructions.map((instruction, index) => (
            <div
              key={index}
              className="rounded-2xl border border-border bg-card p-6 hover:shadow-lg transition-shadow"
            >
              <div className="flex items-start gap-4">
                <div className="flex-shrink-0 w-12 h-12 rounded-xl bg-accent/10 flex items-center justify-center text-accent">
                  {instruction.icon}
                </div>
                <div className="flex-1">
                  <h3 className="text-xl font-bold font-chivo mb-2">{instruction.title}</h3>
                  <p className="text-muted-foreground leading-relaxed">{instruction.description}</p>
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="rounded-2xl border border-border bg-card p-8">
          <h2 className="text-2xl font-bold font-chivo mb-6">Keyboard Shortcuts & Tips</h2>
          <div className="space-y-4">
            {shortcuts.map((shortcut, index) => (
              <div key={index} className="flex items-center gap-4">
                <div className="px-4 py-2 rounded-lg bg-secondary font-mono font-bold text-sm">
                  {shortcut.key}
                </div>
                <p className="text-muted-foreground">{shortcut.description}</p>
              </div>
            ))}
          </div>
        </div>

        {user && (
          <div className="mt-8 text-center">
            <button
              onClick={() => navigate('/editor')}
              className="px-8 py-4 rounded-full bg-accent text-accent-foreground font-bold text-lg hover:opacity-90 transition-all"
            >
              Open Editor
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default Instructions;