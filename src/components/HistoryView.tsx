/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo } from 'react';
import { WeeklyMenu, MenuItem } from '../types';
import { Calendar, Trash2, RefreshCw, ChevronRight, User, Image as ImageIcon, X, Maximize2, Loader2 } from 'lucide-react';
import { format, parseISO, addDays } from 'date-fns';
import { db, doc, deleteDoc } from '../lib/firebase';
import { motion, AnimatePresence } from 'motion/react';

interface HistoryViewProps {
  menus: WeeklyMenu[];
  loading: boolean;
  onRefresh: () => void;
  isAdmin?: boolean;
}

export default function HistoryView({ menus, loading, onRefresh, isAdmin = false }: HistoryViewProps) {
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [viewingMenu, setViewingMenu] = useState<WeeklyMenu | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  
  const executeDelete = async () => {
    if (!confirmDeleteId) return;
    const id = confirmDeleteId;
    setConfirmDeleteId(null);
    setDeletingId(id);
    
    try {
      console.log("正在執行刪除指令，目標 ID:", id);
      const menuRef = doc(db, 'menus', id);
      await deleteDoc(menuRef);
      // Success feedback is handled by real-time sync, but we can add a transient toast if needed
    } catch (error: any) {
      console.error("刪除時發生嚴重錯誤:", error);
      alert(`❌ 刪除失敗：${error.message}`);
    } finally {
      setDeletingId(null);
    }
  };

  const handleDeleteClick = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    if (!id) return;
    setConfirmDeleteId(id);
  };

  const getWeekDayDate = (startDateStr: string, dayName: string) => {
    const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
    const index = days.indexOf(dayName);
    if (index === -1) return startDateStr;
    const startDate = parseISO(startDateStr);
    return format(addDays(startDate, index), 'MM/dd');
  };

  const getMealTypeStyles = (mealType: string) => {
    const type = mealType.toLowerCase();
    if (type.includes('自助餐')) {
      return {
        bg: 'bg-emerald-50',
        border: 'border-emerald-100',
        text: 'text-emerald-700',
        badge: 'bg-emerald-500',
        dot: 'bg-emerald-500'
      };
    }
    if (type.includes('特餐') || type.includes('麵食')) {
      return {
        bg: 'bg-orange-50',
        border: 'border-orange-100',
        text: 'text-orange-700',
        badge: 'bg-orange-500',
        dot: 'bg-orange-600'
      };
    }
    if (type.includes('晚餐')) {
      return {
        bg: 'bg-indigo-50',
        border: 'border-indigo-100',
        text: 'text-indigo-700',
        badge: 'bg-indigo-600',
        dot: 'bg-indigo-600'
      };
    }
    return {
      bg: 'bg-slate-50',
      border: 'border-slate-100',
      text: 'text-slate-600',
      badge: 'bg-slate-400',
      dot: 'bg-slate-400'
    };
  };

  const groupedItems = (items: MenuItem[]) => {
    const groups: { [key: string]: MenuItem[] } = {};
    const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
    
    // Initialize groups in order
    days.forEach(d => groups[d] = []);
    
    items.forEach(item => {
      if (groups[item.dayOfWeek]) {
        groups[item.dayOfWeek].push(item);
      }
    });
    
    return groups;
  };

  const groupedMenusByMonth = useMemo(() => {
    const groups: { [key: string]: WeeklyMenu[] } = {};
    menus.forEach(menu => {
      const date = parseISO(menu.startDate);
      const yearMonth = format(date, 'yyyy-MM');
      if (!groups[yearMonth]) groups[yearMonth] = [];
      groups[yearMonth].push(menu);
    });
    // Sort keys descending (newest first)
    return Object.keys(groups)
      .sort((a, b) => b.localeCompare(a))
      .reduce((acc, key) => {
        acc[key] = groups[key].sort((a, b) => b.startDate.localeCompare(a.startDate));
        return acc;
      }, {} as { [key: string]: WeeklyMenu[] });
  }, [menus]);

  return (
    <div className="max-w-7xl mx-auto">
      <div className="flex items-center justify-between mb-10">
        <div>
          <h1 className="text-4xl font-black text-slate-900 mb-2 tracking-tighter">歷史菜單紀錄</h1>
          <p className="text-slate-500 font-medium">按月份分類管理與過去餐點回顧。</p>
        </div>
        <button 
          onClick={onRefresh}
          className="p-4 bg-white border border-bento-border rounded-2xl text-slate-600 hover:bg-slate-50 transition-all shadow-sm active:scale-95"
        >
          <RefreshCw className={`w-5 h-5 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {menus.length === 0 && !loading ? (
        <div className="bento-card p-24 border-dashed border-2 flex flex-col items-center justify-center text-slate-400 gap-4">
          <Calendar className="w-16 h-16 opacity-10" />
          <p className="text-xs uppercase tracking-widest font-black">No Records Found</p>
        </div>
      ) : (
        <div className="space-y-16">
          {Object.entries(groupedMenusByMonth).map(([yearMonth, monthMenus]) => {
            const [year, month] = yearMonth.split('-');
            return (
              <div key={yearMonth} className="space-y-8">
                <div className="flex items-center gap-6">
                  <div className="flex flex-col relative">
                    <span className="text-6xl font-black text-slate-100 absolute -top-8 -left-2 select-none z-[-1]">{year}</span>
                    <h2 className="text-3xl font-black text-slate-900 relative z-10 flex items-center gap-4 mt-2">
                      {parseInt(month)}月
                      <span className="h-1 w-16 bg-gradient-to-r from-brand-red to-orange-400 rounded-full shadow-lg shadow-brand-red/10"></span>
                    </h2>
                  </div>
                  <div className="ml-auto flex items-center gap-2">
                    <span className="text-[10px] font-black text-brand-gray uppercase tracking-widest bg-slate-50 px-4 py-2 rounded-2xl border border-slate-100">
                      {monthMenus.length} 份紀錄
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {monthMenus.map((menu) => (
                    <div 
                      key={menu.id} 
                      onClick={() => setViewingMenu(menu)}
                      className="bento-card relative hover:border-brand-blue/20 transition-all group flex flex-col hover:-translate-y-2 hover:shadow-2xl cursor-pointer bg-white overflow-visible border-slate-50"
                    >
                      {/* Delete Button - Moved to absolute top-right for maximum visibility */}
                      {isAdmin && (
                        <button 
                          type="button"
                          onClick={(e) => handleDeleteClick(menu.id!, e)}
                          disabled={deletingId === menu.id}
                          className={`absolute -top-3 -right-3 w-10 h-10 rounded-full flex items-center justify-center shadow-lg transition-all z-10 border-4 border-white group/del opacity-0 group-hover:opacity-100 ${
                            deletingId === menu.id 
                              ? 'bg-slate-400 cursor-wait' 
                              : 'bg-brand-red text-white hover:bg-red-700 hover:scale-110'
                          }`}
                          title="刪除紀錄"
                        >
                          {deletingId === menu.id ? (
                            <Loader2 className="w-5 h-5 animate-spin text-white" />
                          ) : (
                            <Trash2 className="w-5 h-5 group-hover/del:animate-bounce" />
                          )}
                        </button>
                      )}
                      <div className="flex items-center gap-4 mb-6">
                        <div className="bg-brand-blue/5 text-brand-blue p-3 rounded-2xl border border-brand-blue/10 group-hover:bg-brand-blue group-hover:text-white transition-all duration-500">
                          <Calendar className="w-5 h-5" />
                        </div>
                        <div className="flex-1">
                          <h3 className="font-bold text-slate-900 leading-tight group-hover:text-brand-blue transition-colors">{menu.startDate}</h3>
                          <p className="text-[10px] text-brand-gray font-black uppercase tracking-widest">Week {menu.weekId.split('-')[1]}</p>
                        </div>
                        {menu.imageUrl && (
                          <button 
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedImage(menu.imageUrl!);
                            }}
                            className="p-2 bg-slate-50 text-slate-400 rounded-xl hover:bg-white hover:text-brand-blue transition-all border border-transparent hover:border-slate-100"
                            title="檢視原始圖片"
                          >
                            <ImageIcon className="w-5 h-5" />
                          </button>
                        )}
                      </div>

                      {menu.imageUrl && (
                        <div className="relative h-32 rounded-xl mb-6 overflow-hidden group/img">
                          <img 
                            src={menu.imageUrl} 
                            alt="Menu thumbnail" 
                            className="w-full h-full object-cover grayscale group-hover:grayscale-0 transition-all duration-500 scale-105 group-hover:scale-100"
                          />
                          <div className="absolute inset-0 bg-brand-blue/10 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                            <Maximize2 className="w-6 h-6 text-white drop-shadow-md" />
                          </div>
                        </div>
                      )}

                      <div className="space-y-4 mb-8 flex-grow">
                        {menu.items.slice(0, 4).map((item, idx) => (
                          <div key={idx} className="flex items-center gap-3 text-sm">
                            <span className="text-[10px] font-black text-brand-blue w-10 shrink-0 uppercase">{item.dayOfWeek.slice(0, 3)}</span>
                            <span className="text-slate-700 font-bold truncate flex-1">{item.dishName}</span>
                          </div>
                        ))}
                        {menu.items.length > 4 && (
                          <p className="text-[10px] text-slate-400 font-black uppercase tracking-widest pl-[52px]">+{menu.items.length - 4} More items</p>
                        )}
                      </div>

                      <div className="flex items-center justify-between pt-4 mt-auto border-t border-slate-50">
                        <div className="flex items-center gap-2 text-[10px] font-bold text-slate-400 uppercase tracking-tighter">
                          <User className="w-3 h-3" />
                          <span>{menu.creatorName || 'System'}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Menu Detail Modal */}
      <AnimatePresence>
        {viewingMenu && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm"
            onClick={() => setViewingMenu(null)}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 20 }}
              className="bg-white w-full max-w-4xl max-h-[90vh] rounded-[2.5rem] shadow-2xl flex flex-col overflow-hidden bento-border"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="p-8 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
                <div className="flex items-center gap-4">
                  <div className="bg-brand-blue text-white p-3 rounded-2xl shadow-lg shadow-brand-blue/20">
                    <Calendar className="w-6 h-6" />
                  </div>
                  <div>
                    <h2 className="text-2xl font-black text-slate-900 tracking-tight">{viewingMenu.startDate} 菜單詳情</h2>
                    <p className="text-xs font-bold text-brand-gray uppercase tracking-widest mt-1">Week {viewingMenu.weekId.split('-')[1]}</p>
                  </div>
                </div>
                <button 
                  onClick={() => setViewingMenu(null)}
                  className="p-3 bg-white border border-slate-200 rounded-2xl hover:bg-slate-50 transition-all"
                >
                  <X className="w-5 h-5 text-slate-400" />
                </button>
              </div>

              <div className="flex-1 overflow-auto p-8 custom-scrollbar">
                <div className="space-y-12">
                  {Object.entries(groupedItems(viewingMenu.items)).map(([day, items]) => (
                    items.length > 0 && (
                      <div key={day} className="space-y-4">
                        <div className="flex items-center justify-between border-b-2 border-slate-100 pb-2">
                          <div className="flex items-center gap-3">
                            <span className="w-1 h-6 bg-brand-red rounded-full shadow-[0_0_8px_rgba(196,30,58,0.2)]"></span>
                            <h3 className="font-black text-slate-900 text-xl uppercase tracking-tight">
                              {day}
                            </h3>
                          </div>
                          <span className="text-xs font-black bg-brand-blue text-white px-4 py-1.5 rounded-full shadow-lg shadow-brand-blue/10">
                            {getWeekDayDate(viewingMenu.startDate, day)}
                          </span>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-start">
                          {/* Each section sorted internaly or just displayed */}
                          {['午餐-自助餐', '午餐-特餐', '午餐-麵食', '晚餐'].map(typeCategory => {
                             const filteredItems = items.filter(it => it.mealType.includes(typeCategory));
                             return filteredItems.length > 0 ? (
                               <div key={typeCategory} className="flex flex-col gap-3">
                                 {filteredItems.map((item, idx) => {
                                   const styles = getMealTypeStyles(item.mealType);
                                   return (
                                     <div key={idx} className={`flex items-center justify-between p-4 rounded-2xl border ${styles.bg} ${styles.border} shadow-sm group/item`}>
                                       <div className="flex flex-col gap-1 w-full">
                                         <div className="flex items-center gap-2">
                                           <span className={`w-1.5 h-1.5 rounded-full ${styles.dot}`}></span>
                                           <span className={`text-[10px] font-black uppercase tracking-widest ${styles.text}`}>
                                             {item.mealType}
                                           </span>
                                         </div>
                                         <span className="font-bold text-slate-800 ml-3.5 leading-tight">
                                           {item.dishName}
                                         </span>
                                       </div>
                                     </div>
                                   );
                                 })}
                               </div>
                             ) : null;
                          })}
                        </div>
                      </div>
                    )
                  ))}
                </div>
              </div>

              {viewingMenu.imageUrl && (
                <div className="p-8 border-t border-slate-100 bg-slate-50/30 flex justify-center">
                  <button
                    onClick={() => setSelectedImage(viewingMenu.imageUrl!)}
                    className="flex items-center gap-3 px-6 py-3 bg-white border border-slate-200 rounded-2xl font-bold text-brand-blue hover:bg-blue-50 transition-all shadow-sm group"
                  >
                    <ImageIcon className="w-5 h-5 transition-transform group-hover:scale-110" />
                    查看原始菜單照片
                  </button>
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Image Preview Modal */}
      <AnimatePresence>
        {selectedImage && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[300] flex items-center justify-center p-4 md:p-12 bg-slate-900/90 backdrop-blur-md"
            onClick={() => setSelectedImage(null)}
          >
            <button 
              className="absolute top-8 right-8 p-3 bg-white/10 hover:bg-white/20 text-white rounded-full transition-colors z-[310] backdrop-blur-md"
              onClick={() => setSelectedImage(null)}
            >
              <X className="w-6 h-6" />
            </button>
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="relative max-w-7xl max-h-[90vh] overflow-auto rounded-3xl shadow-2xl bg-white p-2"
              onClick={(e) => e.stopPropagation()}
            >
              <img 
                src={selectedImage} 
                alt="Selected Menu" 
                className="w-full h-auto object-contain rounded-2xl cursor-zoom-out"
                onClick={() => setSelectedImage(null)}
              />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      {/* Confirmation Modal for Deletion */}
      <AnimatePresence>
        {confirmDeleteId && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[400] flex items-center justify-center p-4 bg-slate-900/80 backdrop-blur-md"
            onClick={() => setConfirmDeleteId(null)}
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              className="bg-white w-full max-w-sm rounded-[2rem] shadow-2xl overflow-hidden border border-slate-100"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="p-8 border-b border-slate-100 flex items-center justify-between bg-brand-red text-white">
                <div className="flex items-center gap-4">
                  <div className="bg-white/20 p-2 rounded-xl">
                    <Trash2 className="w-6 h-6" />
                  </div>
                  <h3 className="text-lg font-black tracking-tight">確定要刪除嗎？</h3>
                </div>
                <button
                  onClick={() => setConfirmDeleteId(null)}
                  className="p-1 hover:bg-white/10 rounded-lg transition-all"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-8 text-center">
                <p className="text-slate-500 text-sm font-medium mb-8">
                  這筆紀錄將會永久從系統中移除，此動作無法復原。
                </p>
                <div className="flex gap-4">
                  <button
                    onClick={() => setConfirmDeleteId(null)}
                    className="flex-1 py-4 bg-slate-100 text-slate-600 rounded-2xl font-bold hover:bg-slate-200 transition-all active:scale-95"
                  >
                    取消
                  </button>
                  <button
                    onClick={executeDelete}
                    className="flex-1 py-4 bg-brand-red text-white rounded-2xl font-black uppercase tracking-widest text-xs hover:bg-red-700 shadow-xl shadow-brand-red/20 transition-all active:scale-95"
                  >
                    確認刪除
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
