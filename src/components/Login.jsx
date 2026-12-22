import { useState } from 'react';
import { supabase } from '../supabase';
import toast from 'react-hot-toast';
import { Lock, Mail, ArrowRight, UserPlus, LogIn } from 'lucide-react';

const Login = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSignUp, setIsSignUp] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      if (isSignUp) {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
        });
        if (error) throw error;

        if (data.session) {
          toast.success('Account created successfully! Welcome!');
        } else {
          toast.success('Sign up successful! Please check your email to confirm, or log in.');
          setIsSignUp(false);
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (error) {
          if (error.message.includes('Invalid login credentials')) {
            toast.error('Invalid credentials. If this is a new Supabase project, click "Create an Account" below!');
          } else {
            throw error;
          }
          return;
        }
        toast.success('Welcome back!');
      }
    } catch (error) {
      console.error(error);
      toast.error(error.message || 'Authentication error. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0B0F19] flex flex-col items-center justify-center p-4 relative overflow-hidden">
      {/* Background ambient glows */}
      
      <div className="z-10 w-full max-w-md bg-[#111622] p-8 sm:p-10 rounded-2xl border border-white/[0.08] relative">
        
        <div className="flex justify-center mb-6">
          <img
            src={`${import.meta.env.BASE_URL}logo.png`}
            alt="Expense Tracker Logo"
            className="w-20 h-20 rounded-2xl object-cover border border-white/[0.1] bg-[#0B0F19]"
          />
        </div>

        <div className="text-center mb-6">
          <h2 className="text-xl font-semibold text-[#F8FAFC] tracking-tight">
            {isSignUp ? 'Create Account' : 'Expense Tracker'}
          </h2>
          <p className="text-xs text-[#94A3B8] mt-1">
            {isSignUp ? 'Set your admin email and password' : 'Sign in to access your dashboard'}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5 relative z-10">
          <div>
            <label className="block text-xs font-bold uppercase tracking-widest text-[#94A3B8] mb-2 ml-1">Email Address</label>
            <div className="relative group/input">
              <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none transition-colors group-focus-within/input:text-blue-400">
                <Mail className="h-5 w-5 text-[#64748B] group-focus-within/input:text-blue-400 transition-colors" />
              </div>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="block w-full pl-12 pr-4 py-3.5 bg-[#161B26] border border-white/[0.08] rounded-2xl text-white placeholder-[#64748B] focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500 transition-all text-sm"
                placeholder="admin@desh.lk"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-widest text-[#94A3B8] mb-2 ml-1">Password</label>
            <div className="relative group/input">
              <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none transition-colors group-focus-within/input:text-blue-400">
                <Lock className="h-5 w-5 text-[#64748B] group-focus-within/input:text-blue-400 transition-colors" />
              </div>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="block w-full pl-12 pr-4 py-3.5 bg-[#161B26] border border-white/[0.08] rounded-2xl text-white placeholder-[#64748B] focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500 transition-all text-sm"
                placeholder="••••••••"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className={`w-full h-11 rounded-xl font-medium text-sm text-white transition-colors flex items-center justify-center gap-2 cursor-pointer ${
              isLoading
                ? 'bg-[#161B26] text-[#64748B] cursor-not-allowed border border-white/[0.08]'
                : 'bg-[#3B82F6] hover:bg-[#2563EB]'
            }`}
          >
            {isLoading ? (
              <div className="w-5 h-5 border-2 border-white/20 border-t-white rounded-full animate-spin"></div>
            ) : (
              <>
                {isSignUp ? <UserPlus className="w-4 h-4" /> : <LogIn className="w-4 h-4" />}
                <span>{isSignUp ? 'CREATE ACCOUNT' : 'SIGN IN'}</span>
                <ArrowRight className="w-4 h-4 group-hover/btn:translate-x-1 transition-transform" />
              </>
            )}
          </button>
        </form>

        <div className="mt-6 pt-5 border-t border-white/[0.06] text-center relative z-10">
          <button
            type="button"
            onClick={() => setIsSignUp(!isSignUp)}
            className="text-xs font-bold text-[#94A3B8] hover:text-blue-400 transition-colors"
          >
            {isSignUp 
              ? 'Already have an account? Sign In' 
              : "First time on this Supabase project? Create an Account"}
          </button>
        </div>
      </div>
    </div>
  );
};

export default Login;
