import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { Moon, Sun, Wallet, User, LogOut, History, Cpu } from 'lucide-react';

// Exact CPU Chip Logo matching the reference image


const Navbar = () => {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <nav className="sticky top-0 z-50 border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex h-16 items-center justify-between">
          <Link to="/" className="flex items-center space-x-2" data-testid="logo-link">
            <Cpu className="h-8 w-8 text-accent" />
            <span className="text-xl sm:text-2xl font-black font-chivo">Make FloorPlan</span>
          </Link>

          <div className="flex items-center gap-2 sm:gap-4">
            {user && (
              <>
                <Link
                  to="/editor"
                  className="hidden sm:flex items-center gap-2 px-4 py-2 rounded-full bg-accent text-accent-foreground font-semibold hover:opacity-90 transition-opacity"
                  data-testid="editor-nav-link"
                >
                  <Cpu className="h-4 w-4" />
                  Editor
                </Link>
                <Link
                  to="/history"
                  className="hidden sm:flex items-center gap-2 px-4 py-2 rounded-full hover:bg-accent/10 transition-colors"
                  data-testid="history-nav-link"
                >
                  <History className="h-4 w-4" />
                  History
                </Link>
                <Link
                  to="/instructions"
                  className="hidden md:flex items-center gap-2 px-4 py-2 rounded-full hover:bg-accent/10 transition-colors"
                  data-testid="instructions-nav-link"
                >
                  Instructions
                </Link>
                <Link
                  to="/subscription"
                  className="flex items-center gap-2 px-3 py-2 rounded-full bg-secondary hover:bg-secondary/80 transition-colors"
                  data-testid="subscription-nav-link"
                >
                  <Wallet className="h-4 w-4" />
                  <span className="hidden sm:inline text-xs font-semibold">Subscription</span>
                </Link>
              </>
            )}
            
            <button
              onClick={toggleTheme}
              className="p-2 rounded-full hover:bg-accent/10 transition-colors"
              data-testid="theme-toggle-button"
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
            </button>

            {user ? (
              <div className="relative group">
                <button
                  className="flex items-center gap-2 p-2 rounded-full hover:bg-accent/10 transition-colors"
                  data-testid="user-menu-button"
                >
                  <User className="h-5 w-5" />
                </button>
                <div className="absolute right-0 mt-2 w-48 rounded-2xl border border-border bg-popover shadow-lg opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all">
                  <div className="p-4 border-b border-border">
                    <p className="font-semibold text-sm">{user.name}</p>
                    <p className="text-xs text-muted-foreground truncate">{user.email}</p>
                  </div>
                  <button
                    onClick={handleLogout}
                    className="w-full flex items-center gap-2 px-4 py-3 text-sm text-destructive hover:bg-destructive/10 transition-colors rounded-b-2xl"
                    data-testid="logout-button"
                  >
                    <LogOut className="h-4 w-4" />
                    Logout
                  </button>
                </div>
              </div>
            ) : (
              <Link
                to="/login"
                className="px-4 sm:px-6 py-2 rounded-full bg-accent text-accent-foreground font-semibold hover:opacity-90 transition-opacity"
                data-testid="login-nav-link"
              >
                Login
              </Link>
            )}
          </div>
        </div>
      </div>
    </nav>
  );
};

export default Navbar;
