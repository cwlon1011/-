/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo } from 'react';
import { 
  auth, 
  googleProvider, 
  signInWithPopup, 
  signOut, 
  onAuthStateChanged,
  db,
  collection,
  query,
  onSnapshot,
  orderBy,
  User,
  Timestamp 
} from './lib/firebase';
import { WeeklyMenu } from './types';
import { LayoutDashboard, ClipboardPaste, History, BarChart3, Search, LogIn, LogOut, Loader2, Utensils } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import ImportView from './components/ImportView';
import HistoryView from './components/HistoryView';
import StatisticsView from './components/StatisticsView';
import SearchView from './components/SearchView';

type View = 'history' | 'import' | 'stats' | 'search';

export default function App() {
  const [view, setView] = useState<View>('history');
  const [menus, setMenus] = useState<WeeklyMenu[]>([]);
  const [fetchingMenus, setFetchingMenus] = useState(true);
  const [user, setUser] = useState<User | null>(null);

  const OWNER_EMAIL = 'cwlon1011@gmail.com';
  const isAdmin = user?.email === OWNER_EMAIL;

  useEffect(() => {
    const unsubAuth = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
    });

    const q = query(collection(db, 'menus'), orderBy('createdAt', 'desc'));
    
    // Switch to onSnapshot for real-time updates - this will handle initial fetch and any changes
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const fetched = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as WeeklyMenu[];
      setMenus(fetched);
      setFetchingMenus(false);
    }, (error) => {
      console.error("Firestore sync error:", error);
      setFetchingMenus(false);
    });

    return () => {
      unsubAuth();
      unsubscribe();
    };
  }, []);

  const handleLogin = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      console.error("Login failed:", err);
    }
  };

  const handleLogout = async () => {
    try {
      await signOut(auth);
      if (view === 'import') setView('history');
    } catch (err) {
      console.error("Logout failed:", err);
    }
  };

  const refreshMenus = () => {
    // onSnapshot handles updates automatically, but we can set loading briefly if user manually refreshes
    setFetchingMenus(true);
    setTimeout(() => setFetchingMenus(false), 300);
  };

  return (
    <div className="min-h-screen bg-bento-bg flex flex-col md:flex-row text-slate-900 font-sans">
      {/* Sidebar - Re-styled for Bento */}
      <aside className="w-full md:w-72 bg-white border-b md:border-b-0 md:border-r border-bento-border flex flex-col shrink-0">
        <div className="p-8 pb-4">
          <div className="flex flex-col gap-1">
            <h1 className="text-2xl font-black tracking-tighter text-brand-blue flex items-center gap-2">
              <span className="w-3 h-3 bg-brand-red rounded-full"></span>
              MealArchive
            </h1>
            <p className="text-[10px] uppercase tracking-widest font-black text-brand-gray">Shihlin Electric</p>
          </div>
        </div>

        <nav className="flex-1 px-4 py-8 space-y-2">
          <NavItem 
            icon={<History className="w-5 h-5" />} 
            label="歷史紀錄" 
            active={view === 'history'} 
            onClick={() => setView('history')} 
          />
          <NavItem 
            icon={<Search className="w-5 h-5" />} 
            label="菜色搜尋" 
            active={view === 'search'} 
            onClick={() => setView('search')} 
          />
          {isAdmin && (
            <NavItem 
              icon={<ClipboardPaste className="w-5 h-5" />} 
              label="匯入菜單" 
              active={view === 'import'} 
              onClick={() => setView('import')} 
            />
          )}
          <NavItem 
            icon={<BarChart3 className="w-5 h-5" />} 
            label="數據統計" 
            active={view === 'stats'} 
            onClick={() => setView('stats')} 
          />
        </nav>

        <div className="p-6 mt-auto">
          {user ? (
            <div className="bento-card p-4 flex flex-col gap-4 bg-white shadow-md border-slate-100">
              <div className="flex items-center gap-3">
                {user.photoURL ? (
                  <img src={user.photoURL} alt={user.displayName || ''} className="w-10 h-10 rounded-xl border border-slate-100" />
                ) : (
                  <div className="w-10 h-10 rounded-xl bg-brand-blue flex items-center justify-center text-white font-bold">
                    {user.displayName?.[0] || 'U'}
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold text-slate-900 truncate">{user.displayName || '使用者'}</p>
                  <p className="text-[10px] font-bold text-slate-400 truncate tracking-tight">{user.email}</p>
                </div>
              </div>
              <button 
                onClick={handleLogout}
                className="w-full py-2 bg-slate-50 text-slate-600 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-red-50 hover:text-brand-red transition-all flex items-center justify-center gap-2"
              >
                <LogOut className="w-3 h-3" />
                登出帳號
              </button>
            </div>
          ) : (
            <div className="bento-card p-4 flex flex-col gap-4 bg-slate-50 border-slate-200/50">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-slate-200 flex items-center justify-center overflow-hidden">
                  <Utensils className="w-5 h-5 text-slate-400" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold text-slate-900 truncate">訪客模式</p>
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">唯讀存取中</p>
                </div>
              </div>
              <button 
                onClick={handleLogin}
                className="w-full py-3 bg-brand-blue text-white rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-blue-800 transition-all shadow-lg shadow-brand-blue/10 flex items-center justify-center gap-2"
              >
                <LogIn className="w-4 h-4" />
                管理者登入
              </button>
            </div>
          )}
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-auto bg-bento-bg scroll-smooth">
        <AnimatePresence mode="wait">
          {view === 'history' && (
            <motion.div
              key="history"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="p-8 max-w-7xl mx-auto"
            >
              <HistoryView 
                menus={menus} 
                loading={fetchingMenus} 
                onRefresh={refreshMenus} 
                isAdmin={isAdmin}
              />
            </motion.div>
          )}
          {view === 'import' && (
            <motion.div
              key="import"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="p-8 max-w-7xl mx-auto"
            >
              <ImportView onImportSuccess={() => {
                refreshMenus();
                setView('history');
              }} />
            </motion.div>
          )}
          {view === 'stats' && (
            <motion.div
              key="stats"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="p-8 max-w-7xl mx-auto"
            >
              <StatisticsView menus={menus} />
            </motion.div>
          )}
          {view === 'search' && (
            <motion.div
              key="search"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="p-8 max-w-7xl mx-auto"
            >
              <SearchView menus={menus} />
            </motion.div>
          )}
        </AnimatePresence>
      </main>
    </div>
  );
}

function NavItem({ icon, label, active, onClick }: { icon: React.ReactNode, label: string, active: boolean, onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={`flex items-center gap-4 w-full p-4 rounded-2xl transition-all duration-300 group ${
        active 
          ? 'bg-brand-blue text-white shadow-lg shadow-brand-blue/20' 
          : 'text-brand-gray hover:bg-slate-50 hover:text-brand-blue hover:shadow-sm'
      }`}
    >
      <div className={`${active ? 'text-white' : 'text-slate-400 group-hover:text-brand-blue'}`}>
        {icon}
      </div>
      <span className="text-sm font-bold">{label}</span>
      {active && (
        <motion.div 
          layoutId="nav-active"
          className="ml-auto w-1.5 h-1.5 rounded-full bg-brand-red shadow-[0_0_8px_rgba(196,30,58,0.6)]"
        />
      )}
    </button>
  );
}
