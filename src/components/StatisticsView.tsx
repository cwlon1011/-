/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo } from 'react';
import { WeeklyMenu, DishFrequency } from '../types';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { AlertTriangle, Calendar, Filter, Clock, TrendingUp, X, MapPin } from 'lucide-react';
import { parseISO, getMonth, getYear, format, addDays } from 'date-fns';
import { motion, AnimatePresence } from 'motion/react';

interface StatisticsViewProps {
  menus: WeeklyMenu[];
}

export default function StatisticsView({ menus }: StatisticsViewProps) {
  const [timeRange, setTimeRange] = useState<'month' | 'year' | 'all'>('month');
  const [selectedMonth, setSelectedMonth] = useState<number>(getMonth(new Date()) + 1);
  const [selectedYear, setSelectedYear] = useState<number>(getYear(new Date()));
  const [selectedDishOccurrences, setSelectedDishOccurrences] = useState<{ name: string; appearances: { date: string; day: string; type: string }[] } | null>(null);

  const filteredMenus = useMemo(() => {
    return menus.filter(menu => {
      const menuDate = parseISO(menu.startDate);
      if (timeRange === 'month') {
        return (getMonth(menuDate) + 1) === selectedMonth && getYear(menuDate) === selectedYear;
      }
      if (timeRange === 'year') {
        return getYear(menuDate) === selectedYear;
      }
      return true;
    });
  }, [menus, timeRange, selectedMonth, selectedYear]);

  const stats = useMemo(() => {
    const counts: Record<string, number> = {};
    const recurringCounts: Record<string, number> = {};
    const occurrences: Record<string, { date: string; day: string; type: string }[]> = {};
    
    // Keywords for items that should be tracked separately
    const recurringKeywords = ['時蔬', '青菜', '水果', '湯', '甜湯', '配菜', '飯'];

    filteredMenus.forEach(menu => {
      menu.items.forEach(item => {
        const name = item.dishName.trim();
        if (!name) return;

        const isRecurring = recurringKeywords.some(k => name.includes(k));
        
        if (isRecurring) {
          recurringCounts[name] = (recurringCounts[name] || 0) + 1;
        } else {
          counts[name] = (counts[name] || 0) + 1;
          if (!occurrences[name]) occurrences[name] = [];
          
          // Calculate exact date for the occurrence
          const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
          const dayIndex = days.indexOf(item.dayOfWeek);
          const exactDate = dayIndex !== -1 
            ? format(addDays(parseISO(menu.startDate), dayIndex), 'yyyy/MM/dd')
            : menu.startDate;

          occurrences[name].push({
            date: exactDate,
            day: item.dayOfWeek,
            type: item.mealType
          });
        }
      });
    });

    const frequencyData: DishFrequency[] = Object.entries(counts)
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);

    const recurringData: DishFrequency[] = Object.entries(recurringCounts)
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);

    return { frequencyData, recurringData, occurrences };
  }, [filteredMenus]);

  const { frequencyData, recurringData, occurrences } = stats;
  const topRepeated = useMemo(() => frequencyData.filter(d => d.count > 1).slice(0, 5), [frequencyData]);
  const totalDishes = useMemo(() => filteredMenus.reduce((acc, m) => acc + m.items.length, 0), [filteredMenus]);

  const handleBarClick = (state: any) => {
    if (state && state.activeLabel) {
      const name = state.activeLabel;
      setSelectedDishOccurrences({
        name,
        appearances: occurrences[name] || []
      });
    }
  };

  const months = Array.from({ length: 12 }, (_, i) => i + 1);
  const years = Array.from({ length: 3 }, (_, i) => getYear(new Date()) - i);

  return (
    <div className="max-w-7xl mx-auto">
      <div className="flex flex-col md:flex-row md:items-end justify-between mb-10 gap-6">
        <div>
          <h1 className="text-4xl font-black text-slate-900 mb-2 tracking-tighter">數據分析報告</h1>
          <p className="text-slate-500 font-medium">追蹤菜色出現頻率與多樣性趨勢。</p>
        </div>
        
        <div className="flex flex-wrap gap-2">
          <div className="bg-white p-1 rounded-2xl border border-slate-200 flex items-center shadow-sm">
            {(['month', 'year', 'all'] as const).map((r) => (
              <button
                key={r}
                onClick={() => setTimeRange(r)}
                className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-widest transition-all ${
                  timeRange === r ? 'bg-brand-blue text-white shadow-lg' : 'text-slate-400 hover:text-slate-600'
                }`}
              >
                {r === 'month' ? '按月' : r === 'year' ? '按年' : '全部'}
              </button>
            ))}
          </div>
          
          {timeRange === 'month' && (
            <select 
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(Number(e.target.value))}
              className="px-4 py-2 bg-white border border-slate-200 rounded-2xl text-sm font-bold text-slate-700 outline-none shadow-sm"
            >
              {months.map(m => <option key={m} value={m}>{m}月</option>)}
            </select>
          )}
          
          {(timeRange === 'month' || timeRange === 'year') && (
            <select 
              value={selectedYear}
              onChange={(e) => setSelectedYear(Number(e.target.value))}
              className="px-4 py-2 bg-white border border-slate-200 rounded-2xl text-sm font-bold text-slate-700 outline-none shadow-sm"
            >
              {years.map(y => <option key={y} value={y}>{y}年</option>)}
            </select>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 mb-8">
        <div className="lg:col-span-8 bento-card border-none">
          <div className="flex items-center justify-between mb-8">
            <h3 className="font-bold text-lg flex items-center gap-2">
              <div className="w-8 h-8 bg-brand-blue/10 text-brand-blue rounded-xl flex items-center justify-center">
                <TrendingUp className="w-4 h-4" />
              </div>
              主菜熱門度
            </h3>
            <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">Main Dishes Frequency</span>
          </div>
          
          <div className="h-[450px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart 
                data={frequencyData} 
                layout="vertical" 
                margin={{ left: 40, right: 30 }}
                onClick={handleBarClick}
                style={{ cursor: 'pointer' }}
              >
                <CartesianGrid strokeDasharray="3 3" horizontal={true} vertical={false} stroke="#f1f5f9" />
                <XAxis type="number" hide />
                <YAxis 
                  dataKey="name" 
                  type="category" 
                  tick={{ fill: '#64748b', fontSize: 11, fontWeight: 700 }} 
                  width={120}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip 
                  cursor={{ fill: '#f8fafc' }}
                  contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 10px 25px rgba(0,0,0,0.1)', padding: '12px' }}
                />
                <Bar dataKey="count" radius={[0, 8, 8, 0]} barSize={24}>
                  {frequencyData.map((entry, index) => {
                    const color = entry.count >= 4 ? '#C41E3A' : entry.count >= 2 ? '#F59E0B' : '#10B981';
                    return (
                      <Cell 
                        key={`cell-${index}`} 
                        fill={color} 
                        fillOpacity={0.9} 
                        className="hover:fill-opacity-100 transition-all" 
                      />
                    );
                  })}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <p className="text-[10px] text-slate-400 mt-4 text-center font-bold uppercase tracking-widest italic">
            💡 點擊長條圖可查看該菜色出現的具體日期
          </p>
        </div>

          <div className="lg:col-span-4 flex flex-col gap-6">
            <div className="bento-card border-none bg-slate-900 text-white shadow-2xl relative overflow-hidden group">
              <div className="absolute top-0 right-0 w-32 h-32 bg-brand-blue/20 rounded-full blur-3xl -translate-y-12 translate-x-12 group-hover:bg-brand-red/20 transition-all duration-700"></div>
              <h3 className="font-bold mb-6 flex items-center gap-2 relative z-10">
                <Calendar className="w-4 h-4 text-emerald-400 shadow-[0_0_12px_rgba(52,211,153,0.4)]" />
                固定/配菜統計
              </h3>
              <div className="space-y-3 relative z-10">
                {recurringData.map((item, idx) => (
                  <div key={idx} className="flex items-center justify-between p-3 rounded-xl bg-white/5 border border-white/5 hover:bg-white/10 transition-colors">
                    <span className="text-sm font-medium">{item.name}</span>
                    <span className="text-[10px] font-black text-emerald-400 bg-emerald-400/10 px-3 py-1 rounded-full border border-emerald-400/20">
                      {item.count} 次
                    </span>
                  </div>
                ))}
              </div>
            </div>
            
            <div className="bento-card bg-white border-slate-100 shadow-xl overflow-hidden group">
              <div className="flex items-center justify-between mb-6">
                <h3 className="font-bold flex items-center gap-2 text-brand-red">
                  <AlertTriangle className="w-4 h-4" />
                  頻繁重複
                </h3>
                <Clock className="w-4 h-4 text-slate-200 group-hover:text-brand-blue transition-colors" />
              </div>
              <div className="space-y-4">
                {topRepeated.map((item, idx) => (
                  <div key={idx} className="flex items-center justify-between text-sm">
                    <span className="font-bold text-slate-700">{item.name}</span>
                    <div className="flex items-center gap-2">
                      <div className="w-20 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                        <div 
                          className={`h-full transition-all duration-1000 ${
                            item.count >= 4 ? 'bg-brand-red shadow-[0_0_8px_rgba(196,30,58,0.4)]' : 
                            item.count >= 2 ? 'bg-amber-400' : 'bg-brand-blue/40'
                          }`}
                          style={{ width: `${(item.count / 5) * 100}%` }}
                        />
                      </div>
                      <span className="text-[10px] font-black text-slate-400">{item.count}次</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="bento-card bg-brand-blue text-white border-none flex flex-col justify-center items-center text-center py-8 shadow-2xl shadow-brand-blue/20 relative overflow-hidden">
              <div className="absolute inset-0 bg-gradient-to-br from-white/10 to-transparent pointer-events-none"></div>
              <div className="text-5xl font-black mb-1">{totalDishes}</div>
              <div className="text-[10px] uppercase tracking-widest font-black opacity-60">本階段累計菜色</div>
            </div>
          </div>
      </div>

      {/* Occurrence Details Modal */}
      <AnimatePresence>
        {selectedDishOccurrences && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[500] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm"
            onClick={() => setSelectedDishOccurrences(null)}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 20 }}
              className="bg-white w-full max-w-lg rounded-[2.5rem] shadow-2xl overflow-hidden border border-slate-100"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="p-8 border-b border-slate-100 flex items-center justify-between bg-brand-blue text-white">
                <div className="flex items-center gap-4">
                  <div className="bg-white/20 p-3 rounded-2xl">
                    <Clock className="w-6 h-6" />
                  </div>
                  <div>
                    <h2 className="text-xl font-black tracking-tight">{selectedDishOccurrences.name}</h2>
                    <p className="text-[10px] font-black uppercase tracking-widest opacity-80">Appearance History</p>
                  </div>
                </div>
                <button 
                  onClick={() => setSelectedDishOccurrences(null)}
                  className="p-2 hover:bg-white/10 rounded-xl transition-all"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-8 max-h-[60vh] overflow-auto custom-scrollbar">
                <div className="space-y-4">
                  {selectedDishOccurrences.appearances.map((app, idx) => (
                    <div key={idx} className="flex items-center justify-between p-4 rounded-2xl bg-slate-50 border border-slate-100 group">
                      <div className="flex items-center gap-4">
                        <div className="bg-white p-2 rounded-xl border border-slate-100 text-slate-400 group-hover:text-brand-blue transition-colors">
                          <Calendar className="w-4 h-4" />
                        </div>
                        <div>
                          <p className="text-sm font-bold text-slate-900">{app.date}</p>
                          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{app.day}</p>
                        </div>
                      </div>
                      <span className="text-[10px] font-black bg-white px-3 py-1.5 rounded-lg border border-slate-200 text-slate-500 shadow-sm uppercase">
                        {app.type}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
              
              <div className="p-8 bg-slate-50 border-t border-slate-100">
                <button
                  onClick={() => setSelectedDishOccurrences(null)}
                  className="w-full py-4 bg-brand-blue text-white rounded-2xl font-black uppercase tracking-widest text-xs hover:bg-blue-800 transition-all shadow-xl shadow-brand-blue/20"
                >
                  關閉視窗
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
