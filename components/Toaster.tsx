import React, { useEffect, useState } from 'react';
import { toast, ToastMessage } from '../services/toast';

export function Toaster(): React.ReactElement {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  useEffect(() => {
    const unsubscribe = toast.subscribe(setToasts);
    return unsubscribe;
  }, []);

  return (
    <div className="fixed bottom-6 right-6 z-[9999] flex flex-col gap-3 pointer-events-none">
      {toasts.map(t => (
        <div key={t.id} className={`pointer-events-auto flex items-center justify-between min-w-[320px] max-w-[400px] p-4 rounded-xl shadow-xl border text-sm font-semibold transition-all duration-300 animate-in slide-in-from-bottom-5 fade-in ${
          t.type === 'success' ? 'bg-[#F0FDF4] text-[#16A34A] border-green-200' :
          t.type === 'error' ? 'bg-red-50 text-red-600 border-red-200' :
          t.type === 'warning' ? 'bg-amber-50 text-amber-600 border-amber-200' :
          t.type === 'processing' ? 'bg-[#F2EFFB] text-[#240A6B] border-[#E9E4F5]' :
          'bg-blue-50 text-blue-600 border-blue-200'
        }`}>
          <div className="flex items-center gap-3">
            <span className="material-symbols-outlined text-xl">
              {t.type === 'success' ? 'check_circle' : 
               t.type === 'error' ? 'error' : 
               t.type === 'warning' ? 'warning' : 
               t.type === 'processing' ? 'sync' : 'info'}
            </span>
            <span className="leading-snug">{t.message}</span>
          </div>
          <button onClick={() => toast.remove(t.id)} className="text-current opacity-60 hover:opacity-100 transition-opacity p-1 ml-4" aria-label="Dismiss">
            <span className="material-symbols-outlined text-lg">close</span>
          </button>
        </div>
      ))}
    </div>
  );
}
