import React from 'react';
import { Link } from 'react-router-dom';
import { Zap, Save, Palette, Download, CreditCard, ArrowRight, Cpu, Undo, Maximize } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

// Custom Chip Logo Component
const ChipLogo = ({ className }) => (
  <svg viewBox="0 0 40 40" className={className} fill="currentColor">
    <rect x="10" y="10" width="20" height="20" rx="2" />
    <rect x="14" y="14" width="12" height="12" rx="1" fill="currentColor" opacity="0.3" />
    {/* Top pins */}
    <rect x="14" y="4" width="3" height="6" rx="1" />
    <rect x="19" y="4" width="3" height="6" rx="1" />
    <rect x="24" y="4" width="3" height="6" rx="1" />
    {/* Bottom pins */}
    <rect x="14" y="30" width="3" height="6" rx="1" />
    <rect x="19" y="30" width="3" height="6" rx="1" />
    <rect x="24" y="30" width="3" height="6" rx="1" />
    {/* Left pins */}
    <rect x="4" y="14" width="6" height="3" rx="1" />
    <rect x="4" y="19" width="6" height="3" rx="1" />
    <rect x="4" y="24" width="6" height="3" rx="1" />
    {/* Right pins */}
    <rect x="30" y="14" width="6" height="3" rx="1" />
    <rect x="30" y="19" width="6" height="3" rx="1" />
    <rect x="30" y="24" width="6" height="3" rx="1" />
  </svg>
);

const Landing = () => {
  const { user } = useAuth();

  const features = [
    {
      icon: <Maximize className="h-8 w-8" />,
      title: 'Unlimited Grid Size',
      description: 'Create floor plans with any dimensions. Design as large as you need.'
    },
    {
      icon: <Cpu className="h-8 w-8" />,
      title: 'Device Palette',
      description: 'Multiple device types with customizable RGB colors for cells and borders.'
    },
    {
      icon: <Zap className="h-8 w-8" />,
      title: 'Smart Fill Tool',
      description: 'Click & hold to fill cells directionally with smooth animations.'
    },
    {
      icon: <Save className="h-8 w-8" />,
      title: 'Save & Copy',
      description: 'Save your designs, duplicate them, and manage with search functionality.'
    },
    {
      icon: <Download className="h-8 w-8" />,
      title: 'Multiple Formats',
      description: 'Export your floor plans in JSON, PNG, or PDF format.'
    },
    {
      icon: <Undo className="h-8 w-8" />,
      title: 'Full Undo/Redo',
      description: 'Undo any action with Ctrl+Z. Your work is always recoverable.'
    }
  ];

  const pricingTiers = [
    { amount: 99, days: 4, label: 'Starter' },
    { amount: 199, days: 10, label: 'Pro', popular: true },
  ];

  return (
    <div className="min-h-screen">
      <section className="relative min-h-[90vh] flex items-center justify-center overflow-hidden">
        <div className="absolute inset-0 grid-pattern z-0" />
        
        <div className="relative z-10 text-center px-4 max-w-5xl mx-auto">
          <div className="mb-6 flex justify-center">
            <Cpu className="h-24 w-24 sm:h-32 sm:w-32 text-accent" />
          </div>
          
          <h1 className="text-4xl sm:text-5xl md:text-6xl lg:text-7xl font-black font-chivo tracking-tight leading-none mb-6" data-testid="hero-title">
            Make FloorPlan
          </h1>
          <p className="text-xl sm:text-2xl md:text-3xl text-accent font-bold mb-4">
            Create floor plans in minutes
          </p>
          <p className="text-base sm:text-lg md:text-xl text-muted-foreground max-w-2xl mx-auto mb-8 leading-relaxed">
            Professional VLSI layout editor with unlimited grid size, device palettes, and seamless export options. 
            Make your design life easy.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center items-center">
            {user ? (
              <Link
                to="/editor"
                className="px-6 sm:px-8 py-3 sm:py-4 rounded-full bg-accent text-accent-foreground font-bold text-base sm:text-lg hover:opacity-90 transition-all active:scale-95 flex items-center gap-2"
                data-testid="get-started-button"
              >
                Open Editor <ArrowRight className="h-5 w-5" />
              </Link>
            ) : (
              <>
                <Link
                  to="/register"
                  className="px-6 sm:px-8 py-3 sm:py-4 rounded-full bg-accent text-accent-foreground font-bold text-base sm:text-lg hover:opacity-90 transition-all active:scale-95 flex items-center gap-2"
                  data-testid="get-started-button"
                >
                  Get Started <ArrowRight className="h-5 w-5" />
                </Link>
                <Link
                  to="/login"
                  className="px-6 sm:px-8 py-3 sm:py-4 rounded-full bg-secondary text-secondary-foreground font-medium text-base sm:text-lg hover:bg-secondary/80 transition-all"
                  data-testid="login-link-hero"
                >
                  Login
                </Link>
              </>
            )}
          </div>
        </div>
      </section>

      <section className="py-16 sm:py-24 px-4 bg-secondary/30" data-testid="features-section">
        <div className="max-w-7xl mx-auto">
          <h2 className="text-3xl sm:text-4xl md:text-5xl font-bold font-chivo text-center mb-4">Powerful Features</h2>
          <p className="text-center text-muted-foreground mb-12 sm:mb-16 text-base sm:text-lg">Everything you need to create professional floor plans</p>
          
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
            {features.map((feature, index) => (
              <div
                key={index}
                className="group relative overflow-hidden rounded-2xl sm:rounded-3xl border border-border bg-card p-6 sm:p-8 hover:border-accent/50 transition-all duration-500"
                data-testid={`feature-card-${index}`}
              >
                <div className="text-accent mb-4">{feature.icon}</div>
                <h3 className="text-xl sm:text-2xl font-bold font-chivo mb-3">{feature.title}</h3>
                <p className="text-muted-foreground leading-relaxed text-sm sm:text-base">{feature.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="py-16 sm:py-24 px-4" data-testid="pricing-section">
        <div className="max-w-7xl mx-auto">
          <h2 className="text-3xl sm:text-4xl md:text-5xl font-bold font-chivo text-center mb-4">Simple Pricing</h2>
          <p className="text-center text-muted-foreground mb-12 sm:mb-16 text-base sm:text-lg">Subscribe for the duration you need</p>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-8 max-w-4xl mx-auto">
            {pricingTiers.map((tier, index) => (
              <div
                key={index}
                className={`flex flex-col p-6 sm:p-8 rounded-2xl sm:rounded-3xl border bg-card hover:shadow-2xl transition-all duration-300 relative overflow-hidden ${
                  tier.popular
                    ? 'border-accent shadow-[0_0_20px_rgba(59,130,246,0.3)]'
                    : 'border-border'
                }`}
                data-testid={`pricing-card-${index}`}
              >
                {tier.popular && (
                  <div className="absolute top-4 right-4 px-3 py-1 rounded-full bg-accent text-accent-foreground text-xs font-bold">
                    POPULAR
                  </div>
                )}
                <div className="mb-6">
                  <h3 className="text-xl sm:text-2xl font-bold font-chivo mb-2">{tier.label}</h3>
                  <div className="flex items-baseline gap-2">
                    <span className="text-3xl sm:text-4xl font-black font-chivo">₹{tier.amount}</span>
                  </div>
                </div>
                <div className="mb-6 p-4 rounded-2xl bg-accent/10">
                  <p className="text-center">
                    <span className="text-2xl sm:text-3xl font-bold font-mono text-accent">{tier.days}</span>
                    <span className="text-muted-foreground"> days access</span>
                  </p>
                </div>
                <ul className="space-y-3 mb-8 flex-grow text-sm sm:text-base">
                  <li className="flex items-center gap-2">
                    <div className="h-5 w-5 rounded-full bg-accent/20 flex items-center justify-center flex-shrink-0">
                      <div className="h-2 w-2 rounded-full bg-accent" />
                    </div>
                    Full editor access
                  </li>
                  <li className="flex items-center gap-2">
                    <div className="h-5 w-5 rounded-full bg-accent/20 flex items-center justify-center flex-shrink-0">
                      <div className="h-2 w-2 rounded-full bg-accent" />
                    </div>
                    Unlimited floor plans
                  </li>
                  <li className="flex items-center gap-2">
                    <div className="h-5 w-5 rounded-full bg-accent/20 flex items-center justify-center flex-shrink-0">
                      <div className="h-2 w-2 rounded-full bg-accent" />
                    </div>
                    Export JSON, PNG & PDF
                  </li>
                  <li className="flex items-center gap-2">
                    <div className="h-5 w-5 rounded-full bg-accent/20 flex items-center justify-center flex-shrink-0">
                      <div className="h-2 w-2 rounded-full bg-accent" />
                    </div>
                    Copy & paste floor plans
                  </li>
                </ul>
                {!user && (
                  <Link
                    to="/register"
                    className={`w-full py-3 rounded-full font-bold text-center transition-all ${
                      tier.popular
                        ? 'bg-accent text-accent-foreground hover:opacity-90'
                        : 'bg-secondary text-secondary-foreground hover:bg-secondary/80'
                    }`}
                    data-testid={`pricing-cta-${index}`}
                  >
                    Get Started
                  </Link>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="py-16 sm:py-24 px-4 bg-accent/5">
        <div className="max-w-4xl mx-auto text-center">
          <h2 className="text-3xl sm:text-4xl md:text-5xl font-bold font-chivo mb-6">Ready to Start?</h2>
          <p className="text-base sm:text-lg text-muted-foreground mb-8">
            Join professionals creating advanced floor plans with Make FloorPlan today.
          </p>
          {!user && (
            <Link
              to="/register"
              className="inline-flex items-center gap-2 px-6 sm:px-8 py-3 sm:py-4 rounded-full bg-accent text-accent-foreground font-bold text-base sm:text-lg hover:opacity-90 transition-all active:scale-95"
              data-testid="final-cta-button"
            >
              Create Free Account <ArrowRight className="h-5 w-5" />
            </Link>
          )}
        </div>
      </section>
    </div>
  );
};

export default Landing;
