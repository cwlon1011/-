/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef } from 'react';
import { auth, db, collection, addDoc, Timestamp } from '../lib/firebase';
import { MenuItem, WeeklyMenu } from '../types';
import { ClipboardPaste, AlertCircle, CheckCircle2, Loader2, Info, FileUp, Upload, Image as ImageIcon, Sparkles } from 'lucide-react';
import { format, startOfWeek, addDays, parseISO } from 'date-fns';
import * as XLSX from 'xlsx';
import { analyzeMenuImage, analyzeMenuText } from '../services/geminiService';

interface ImportViewProps {
  onImportSuccess: () => void;
}

export default function ImportView({ onImportSuccess }: ImportViewProps) {
  const [pastedData, setPastedData] = useState('');
  const [loading, setLoading] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<MenuItem[]>([]);
  const [currentImageUrl, setCurrentImageUrl] = useState<string | null>(null);
  const [weekStartDate, setWeekStartDate] = useState(format(startOfWeek(new Date(), { weekStartsOn: 1 }), 'yyyy-MM-dd'));
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  const processWorkbook = async (workbook: XLSX.WorkBook) => {
    setIsAnalyzing(true);
    setError(null);
    try {
      const firstSheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[firstSheetName];
      const rows = XLSX.utils.sheet_to_json(worksheet, { header: 1 }) as any[][];

      if (rows.length < 2) {
        throw new Error("檔案內容過少，無法解析。");
      }

      // 1. Try our direct heuristic first
      let items: MenuItem[] = [];
      const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
      const dayNamesZH = ["週一", "週二", "週三", "週四", "週五", "週六", "週日", "星期一", "星期二", "星期三", "星期四", "星期五", "星期六", "星期日"];
      
      // Look for the header row that contains days (it might not be rows[0])
      let headerRowIndex = -1;
      for (let i = 0; i < Math.min(rows.length, 20); i++) {
        const row = rows[i];
        if (!row || !Array.isArray(row)) continue;
        const mappedRow = row.map(c => String(c || '').trim());
        if (mappedRow.some(h => h && dayNamesZH.some(zh => h.includes(zh)))) {
          headerRowIndex = i;
          break;
        }
      }

      if (headerRowIndex !== -1) {
        const header = rows[headerRowIndex].map(c => String(c || '').trim());
        for (let i = headerRowIndex + 1; i < rows.length; i++) {
          const row = rows[i];
          if (!row || !Array.isArray(row)) continue;
          
          const mealType = String(row[0] || '便當');
          for (let j = 1; j < header.length; j++) {
            const dishName = String(row[j] || '').trim();
            if (dishName && dishName !== 'null' && dishName !== 'undefined' && dishName.length > 1 && isNaN(Number(dishName))) {
              items.push({
                dishName,
                mealType,
                dayOfWeek: findDayFromText(header[j]) || days[j-1] || 'Monday'
              });
            }
          }
        }
      }

      // 2. If heuristic fails or extracted very little (e.g., < 3 items), fallback to AI
      if (items.length < 5) {
        // Convert workbook to a dense text representation for the AI
        const csv = XLSX.utils.sheet_to_csv(worksheet);
        const aiItems = await analyzeMenuText(csv);
        if (aiItems.length > 0) {
          items = aiItems;
        }
      }

      if (items.length === 0) {
        throw new Error("無法辨識菜單內容。請確認 Excel 格式，或改用「菜單照片」上傳。");
      }
      setPreview(items);
    } catch (err: any) {
      setError("解析失敗: " + err.message);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleFileChange = async (file: File) => {
    setError(null);
    const isImage = file.type.startsWith('image/');
    
    if (isImage) {
      setIsAnalyzing(true);
      try {
        const reader = new FileReader();
        const base64Promise = new Promise<{full: string, data: string, type: string}>((resolve) => {
          reader.onload = () => {
            const result = reader.result as string;
            resolve({
              full: result,
              data: result.split(',')[1],
              type: file.type
            });
          };
          reader.readAsDataURL(file);
        });
        
        const { full, data, type } = await base64Promise;
        setCurrentImageUrl(full);
        const items = await analyzeMenuImage(data, type);
        if (items.length > 0) {
          setPreview(items);
        } else {
          setError("AI 無法從圖片中解析出菜色，請試著換一張清晰一點的照片。");
        }
      } catch (err: any) {
        setError("AI 解析出錯: " + err.message);
      } finally {
        setIsAnalyzing(false);
      }
    } else {
      setCurrentImageUrl(null);
      // Improved Excel handling using ArrayBuffer for better .xls support
      const reader = new FileReader();
      reader.onload = (evt) => {
        try {
          const data = new Uint8Array(evt.target?.result as ArrayBuffer);
          const workbook = XLSX.read(data, { type: 'array' });
          processWorkbook(workbook);
        } catch (err: any) {
          setError("Excel 檔案解析失敗 (或是檔案格式不支援): " + err.message);
        }
      };
      reader.readAsArrayBuffer(file);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleFileChange(file);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) handleFileChange(file);
  };

  const parseData = () => {
    if (!pastedData.trim()) return;
    setError(null);
    try {
      const workbook = XLSX.read(pastedData, { type: 'string', raw: true });
      processWorkbook(workbook);
    } catch (err: any) {
      setError(err.message || "解析失敗");
      setPreview([]);
    }
  };

  const findDayFromText = (text: string | null | undefined): string | null => {
    if (!text) return null;
    const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
    const zhDays = ["一", "二", "三", "四", "五", "六", "日"];
    for (let i = 0; i < zhDays.length; i++) {
      if (text.includes(zhDays[i])) return days[i];
    }
    return null;
  };

  const handleSave = async () => {
    if (preview.length === 0) return;
    
    setLoading(true);
    try {
      const startDate = parseISO(weekStartDate);
      const endDate = addDays(startDate, 6);
      
      const newMenu: WeeklyMenu = {
        weekId: format(startDate, 'yyyy-ww'),
        startDate: format(startDate, 'yyyy-MM-dd'),
        endDate: format(endDate, 'yyyy-MM-dd'),
        items: preview,
        createdAt: Timestamp.now(),
        createdBy: auth.currentUser?.uid || 'guest',
        creatorName: auth.currentUser?.displayName || '公司同仁',
        imageUrl: currentImageUrl || undefined
      };

      await addDoc(collection(db, 'menus'), newMenu);
      onImportSuccess();
    } catch (err: any) {
      setError("儲存失敗: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto">
      <div className="mb-8">
        <h1 className="text-4xl font-black text-slate-900 mb-2 tracking-tighter">匯入每週菜單</h1>
        <p className="text-slate-500 font-medium">從 Excel 複製菜單內容並貼上到下方，快速建立數位存檔。</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-7 space-y-6">
          <div className="bento-card">
            <div className="flex items-center justify-between mb-6">
              <h2 className="font-bold text-lg flex items-center gap-2">
                <span className="w-2 h-2 bg-brand-red rounded-full"></span>
                快速貼上內容
              </h2>
            </div>
            
            <label className="block text-xs font-bold text-brand-gray uppercase tracking-widest mb-2">
              起始日期 (週一)
            </label>
            <input 
              type="date" 
              value={weekStartDate}
              onChange={(e) => setWeekStartDate(e.target.value)}
              className="w-full p-4 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-brand-blue mb-8 bg-slate-50 font-medium"
            />

            <label className="block text-xs font-bold text-brand-gray uppercase tracking-widest mb-2">
              快速貼上內容 或 上傳檔案
            </label>
            
            <div 
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              onClick={() => !isAnalyzing && fileInputRef.current?.click()}
              className={`w-full h-40 mb-4 border-2 border-dashed rounded-3xl flex flex-col items-center justify-center cursor-pointer transition-all gap-3 relative overflow-hidden ${
                isDragging 
                  ? 'border-brand-blue bg-blue-50' 
                  : isAnalyzing 
                    ? 'border-slate-100 bg-slate-50 cursor-wait'
                    : 'border-slate-200 bg-slate-50 hover:border-brand-blue/30 hover:bg-slate-100'
              }`}
            >
              {isAnalyzing && (
                <div className="absolute inset-0 bg-white/80 backdrop-blur-sm flex flex-col items-center justify-center gap-3 z-10">
                  <Loader2 className="w-8 h-8 animate-spin text-brand-blue" />
                  <div className="flex items-center gap-2 text-brand-blue font-bold">
                    <Sparkles className="w-4 h-4 animate-pulse" />
                    <span>AI 正在辨識您的菜單圖片...</span>
                  </div>
                </div>
              )}
              
              <input 
                type="file" 
                ref={fileInputRef} 
                onChange={handleFileUpload} 
                className="hidden" 
                accept=".xlsx, .xls, image/*"
                disabled={isAnalyzing}
              />
              <div className="flex gap-4">
                <Upload className={`w-8 h-8 ${isDragging ? 'text-brand-blue' : 'text-slate-300'}`} />
                <ImageIcon className={`w-8 h-8 ${isDragging ? 'text-brand-blue' : 'text-slate-300'}`} />
              </div>
              <div className="text-center flex flex-col items-center gap-2">
                <p className="text-sm font-bold text-slate-500 px-4">
                  拖曳 Excel / 菜單照片 至此，或者
                </p>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    fileInputRef.current?.click();
                  }}
                  className="bg-brand-blue text-white px-6 py-2 rounded-xl text-sm font-black uppercase tracking-widest hover:bg-blue-800 transition-all shadow-lg shadow-brand-blue/20 active:scale-95"
                >
                  選取檔案上傳
                </button>
                <p className="text-[10px] text-slate-400 font-black uppercase tracking-widest mt-1">
                  Supported: XLSX, XLS, JPG, PNG
                </p>
              </div>
            </div>

            <div className="relative">
              <textarea
                className="w-full h-48 p-6 rounded-2xl border-2 border-dashed border-slate-200 focus:border-brand-blue focus:ring-0 bg-slate-50/50 font-mono text-sm resize-none transition-all"
                placeholder="或者將 Excel 儲存格貼至此處..."
                value={pastedData}
                onChange={(e) => setPastedData(e.target.value)}
                onBlur={parseData}
              />
            </div>
            
            <button
              onClick={parseData}
              className="mt-6 w-full py-3 bg-slate-100 text-slate-600 rounded-xl hover:bg-slate-200 transition-all font-bold text-sm tracking-tight"
            >
              重新解析資料
            </button>
          </div>

          <div className="bento-card bg-blue-50 border-blue-100 flex gap-4">
            <Info className="w-5 h-5 text-brand-blue shrink-0" />
            <div className="text-xs text-blue-900 leading-relaxed">
              <p className="font-bold mb-1">格式建議：</p>
              <ul className="list-disc list-inside space-y-1">
                <li>第一列標頭包含：週一、週二... 等關鍵字。</li>
                <li>或是第一欄包含：週一、週二... 等關鍵字。</li>
                <li>內容請盡量簡潔，系統會自動偵測菜名。</li>
              </ul>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 space-y-6">
          <div className="bento-card bg-slate-900 text-white border-none flex flex-col min-h-[400px]">
            <div className="flex justify-between items-center mb-6">
              <h2 className="font-bold text-lg">解析預覽</h2>
              {preview.length > 0 && (
                <span className="text-[10px] uppercase tracking-widest font-black bg-brand-blue text-white py-1 px-3 rounded-full shadow-[0_0_10px_rgba(0,71,149,0.5)]">
                  {preview.length} Dishes
                </span>
              )}
            </div>

            {error && (
              <div className="bg-brand-red/10 text-brand-red p-4 rounded-xl flex items-center gap-3 mb-6 text-sm border border-brand-red/20">
                <AlertCircle className="w-4 h-4 shrink-0" />
                {error}
              </div>
            )}

            <div className="flex-1 overflow-auto max-h-[500px] mb-8 pr-2 custom-scrollbar">
              {preview.length > 0 ? (
                <div className="space-y-3">
                  {preview.map((item, idx) => (
                    <div key={idx} className="flex items-center justify-between p-4 rounded-xl bg-white/5 border border-white/5 hover:bg-white/10 transition-colors">
                      <div className="flex flex-col">
                        <span className="text-[10px] font-black uppercase tracking-wider text-brand-silver opacity-80">{item.dayOfWeek} • {item.mealType}</span>
                        <span className="text-sm font-bold text-white mt-1">{item.dishName}</span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="h-full flex flex-col items-center justify-center text-slate-500 gap-4 py-20">
                  <ClipboardPaste className="w-12 h-12 opacity-10" />
                  <p className="text-xs uppercase tracking-widest font-black">No Data Parsed</p>
                </div>
              )}
            </div>

            <button
              onClick={handleSave}
              disabled={loading || preview.length === 0}
              className={`w-full py-4 rounded-2xl font-black uppercase tracking-widest text-xs flex items-center justify-center gap-3 transition-all ${
                loading || preview.length === 0 
                  ? 'bg-slate-800 text-slate-600 cursor-not-allowed' 
                  : 'bg-brand-red text-white hover:bg-red-700 shadow-xl shadow-brand-red/20 group'
              }`}
            >
              {loading ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                <CheckCircle2 className="w-5 h-5 group-hover:scale-110 transition-transform" />
              )}
              解析並存檔
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
