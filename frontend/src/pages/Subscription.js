import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Calendar, CreditCard, CheckCircle, AlertCircle, Clock } from 'lucide-react';
import { toast } from 'sonner';
import axios from 'axios';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const Subscription = () => {
  const { user, token, refreshUser } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);

  const pricingTiers = [
    { amount: 9900, days: 4, label: 'Starter' },
    { amount: 19900, days: 10, label: 'Pro', popular: true },
  ];

  const loadRazorpayScript = () => {
    return new Promise((resolve) => {
      if (window.Razorpay) {
        resolve(true);
        return;
      }
      const script = document.createElement('script');
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });
  };

  const handlePurchase = async (amount, days) => {
    if (!user) {
      navigate('/login');
      return;
    }

    setLoading(true);

    try {
      const scriptLoaded = await loadRazorpayScript();
      if (!scriptLoaded) {
        toast.error('Failed to load payment gateway');
        setLoading(false);
        return;
      }

      const orderResponse = await axios.post(
        `${API}/payments/create-order`,
        { amount, days },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      const { order_id, amount: orderAmount, currency, key_id } = orderResponse.data;

      const options = {
        key: key_id,
        amount: orderAmount,
        currency: currency,
        name: 'Make FloorPlan',
        description: `${days} days subscription`,
        order_id: order_id,
        handler: async (response) => {
          try {
            await axios.post(
              `${API}/payments/verify`,
              {
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
                days: days,
              },
              { headers: { Authorization: `Bearer ${token}` } }
            );
            await refreshUser();
            toast.success(`Successfully subscribed for ${days} days!`);
          } catch (error) {
            toast.error('Payment verification failed');
          }
        },
        prefill: {
          name: user.name,
          email: user.email,
        },
        theme: {
          color: '#3b82f6',
        },
      };

      const razorpay = new window.Razorpay(options);
      razorpay.open();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to create payment order');
    } finally {
      setLoading(false);
    }
  };

  if (!user) {
    return null;
  }

  const hasActiveSubscription = user.subscription_expires && new Date(user.subscription_expires) > new Date();
  const daysRemaining = hasActiveSubscription 
    ? Math.ceil((new Date(user.subscription_expires) - new Date()) / (1000 * 60 * 60 * 24))
    : 0;

  return (
    <div className="min-h-[calc(100vh-4rem)] py-12 px-4">
      <div className="max-w-7xl mx-auto">
        <div className="mb-12 text-center">
          <h1 className="text-4xl md:text-5xl font-black font-chivo mb-4" data-testid="subscription-title">
            Your Subscription
          </h1>
          <div className="inline-flex items-center gap-3 px-8 py-4 rounded-2xl bg-accent/10 border border-accent/20">
            <Calendar className="h-8 w-8 text-accent" />
            <div className="text-left">
              <p className="text-sm text-muted-foreground">Subscription Status</p>
              {hasActiveSubscription ? (
                <p className="text-2xl font-black font-mono text-accent" data-testid="days-remaining">
                  {daysRemaining} days left
                </p>
              ) : (
                <p className="text-xl font-bold text-destructive">Expired</p>
              )}
            </div>
          </div>
          {hasActiveSubscription && (
            <p className="text-sm text-muted-foreground mt-4">
              Expires on {new Date(user.subscription_expires).toLocaleDateString()}
            </p>
          )}
        </div>

        <div className="mb-12">
          <h2 className="text-3xl font-bold font-chivo text-center mb-4">
            {hasActiveSubscription ? 'Extend Your Subscription' : 'Subscribe Now'}
          </h2>
          <p className="text-center text-muted-foreground mb-8">
            Get full access to the floor plan editor and all features
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-4xl mx-auto">
            {pricingTiers.map((tier, index) => (
              <div
                key={index}
                className={`flex flex-col p-8 rounded-3xl border bg-card hover:shadow-2xl transition-all duration-300 relative overflow-hidden ${
                  tier.popular
                    ? 'border-accent shadow-[0_0_20px_rgba(59,130,246,0.3)]'
                    : 'border-border'
                }`}
                data-testid={`subscription-tier-${index}`}
              >
                {tier.popular && (
                  <div className="absolute top-4 right-4 px-3 py-1 rounded-full bg-accent text-accent-foreground text-xs font-bold">
                    POPULAR
                  </div>
                )}
                <div className="mb-6">
                  <h3 className="text-2xl font-bold font-chivo mb-2">{tier.label}</h3>
                  <div className="flex items-baseline gap-2">
                    <span className="text-4xl font-black font-chivo">₹{tier.amount / 100}</span>
                  </div>
                </div>
                <div className="mb-6 p-4 rounded-2xl bg-accent/10">
                  <p className="text-center">
                    <span className="text-3xl font-bold font-mono text-accent">{tier.days}</span>
                    <span className="text-muted-foreground"> days</span>
                  </p>
                </div>
                <ul className="space-y-3 mb-8 flex-grow">
                  <li className="flex items-center gap-2 text-sm">
                    <CheckCircle className="h-4 w-4 text-accent" />
                    Full editor access
                  </li>
                  <li className="flex items-center gap-2 text-sm">
                    <CheckCircle className="h-4 w-4 text-accent" />
                    Unlimited floor plans
                  </li>
                  <li className="flex items-center gap-2 text-sm">
                    <CheckCircle className="h-4 w-4 text-accent" />
                    Copy & paste designs
                  </li>
                  <li className="flex items-center gap-2 text-sm">
                    <CheckCircle className="h-4 w-4 text-accent" />
                    Export JSON & PNG
                  </li>
                </ul>
                <button
                  onClick={() => handlePurchase(tier.amount, tier.days)}
                  disabled={loading}
                  className={`w-full py-3 rounded-full font-bold text-center transition-all disabled:opacity-50 disabled:cursor-not-allowed ${
                    tier.popular
                      ? 'bg-accent text-accent-foreground hover:opacity-90'
                      : 'bg-secondary text-secondary-foreground hover:bg-secondary/80'
                  }`}
                  data-testid={`purchase-button-${index}`}
                >
                  {loading ? 'Processing...' : hasActiveSubscription ? 'Extend' : 'Subscribe'}
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="max-w-3xl mx-auto">
          <h3 className="text-2xl font-bold font-chivo mb-6 text-center">How It Works</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="text-center p-6 rounded-2xl bg-card border border-border">
              <div className="w-12 h-12 rounded-full bg-accent/10 flex items-center justify-center mx-auto mb-4">
                <CreditCard className="h-6 w-6 text-accent" />
              </div>
              <h4 className="font-bold mb-2">1. Subscribe</h4>
              <p className="text-sm text-muted-foreground">Choose a plan and complete payment via Razorpay</p>
            </div>
            <div className="text-center p-6 rounded-2xl bg-card border border-border">
              <div className="w-12 h-12 rounded-full bg-accent/10 flex items-center justify-center mx-auto mb-4">
                <CheckCircle className="h-6 w-6 text-accent" />
              </div>
              <h4 className="font-bold mb-2">2. Create</h4>
              <p className="text-sm text-muted-foreground">Design unlimited floor plans during your subscription</p>
            </div>
            <div className="text-center p-6 rounded-2xl bg-card border border-border">
              <div className="w-12 h-12 rounded-full bg-accent/10 flex items-center justify-center mx-auto mb-4">
                <Clock className="h-6 w-6 text-accent" />
              </div>
              <h4 className="font-bold mb-2">3. Extend</h4>
              <p className="text-sm text-muted-foreground">Renew anytime to keep access to your tools</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Subscription;
