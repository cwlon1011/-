/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo } from 'react';
import { WeeklyMenu } from '../types';
import { Search, Utensils, Calendar, Info } from 'lucide-react';
import { motion } from 'motion/react';

interface SearchViewProps {
  menus: WeeklyMenu[];
}

export default function SearchView({ menus }: SearchViewProps) {
  const [query, setQuery] = useState('');

  const searchResults = useMemo(() => {
    if (!query.trim()) return [];
    const normalizedQuery = query.toLowerCase();
    
    const results: Array<{ dishName: string, day: string, meal: string, weekRange: string }> = [];
    
    menus.forEach(menu => {
      menu.items.forEach(item => {
        if (item.dishName.toLowerCase().includes(normalizedQuery)) {
          results.push({
            dishName: item.dishName,
            day: item.dayOfWeek,
            meal: item.mealType,
            weekRange: `${menu.startDate} ~ ${menu.endDate}`
          });
        }
      });
    });
    
    return results;
  }, [query, menus]);

  return (
    <div className="max-w-7xl mx-auto">
      <div className="mb-10">
        <h1 className="text-4xl font-black text-slate-900 mb-2 tracking-tighter">菜色搜尋</h1>
        <p className="text-slate-500 font-medium">輸入關鍵字找尋過去出現過的菜色及其日期。</p>
      </div>

      <div className="relative mb-12">
        <Search className="absolute left-6 top-1/2 -translate-y-1/2 w-6 h-6 text-slate-300" />
        <input 
          type="text"
          placeholder="搜尋菜名... (例如: 排骨, 雞腿)"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="w-full pl-16 pr-6 py-6 rounded-[24px] border border-bento-border focus:outline-none focus:ring-4 focus:ring-brand-blue/10 focus:border-brand-blue bg-white shadow-xl shadow-slate-100 text-xl font-bold tracking-tight"
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {searchResults.length > 0 ? (
          searchResults.map((res, idx) => (
            <motion.div 
              key={idx}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.05 }}
              className="bento-card flex items-center gap-6 group hover:border-brand-blue/30 transition-all cursor-default"
            >
              <div className="bg-slate-50 p-4 rounded-2xl text-brand-blue group-hover:bg-blue-50 transition-colors">
                <Utensils className="w-6 h-6" />
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="font-black text-slate-900 text-xl tracking-tight">{res.dishName}</h3>
                <div className="flex flex-wrap gap-x-4 gap-y-1 mt-2">
                  <div className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-slate-400">
                    <Calendar className="w-3 h-3 text-brand-red" />
                    <span>{res.weekRange}</span>
                  </div>
                  <div className="text-[10px] font-black uppercase tracking-widest text-brand-blue bg-blue-50 px-2.5 py-0.5 rounded-full border border-blue-100">
                    {res.meal}
                  </div>
                </div>
              </div>
            </motion.div>
          ))
        ) : query.trim() ? (
          <div className="col-span-full text-center py-32 text-slate-400">
            <p className="text-xs font-black uppercase tracking-widest">No matching records</p>
          </div>
        ) : (
          <div className="col-span-full text-center py-32 text-slate-400">
             <Info className="w-12 h-12 mx-auto mb-4 opacity-5" />
            <p className="text-xs font-black uppercase tracking-widest">Type to search the archive</p>
          </div>
        )}
      </div>
    </div>
  );
}
