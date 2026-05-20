type ToastType = 'success' | 'error' | 'info' | 'warning' | 'processing';

export interface ToastMessage {
  id: string;
  message: string;
  type: ToastType;
}

type ToastListener = (toasts: ToastMessage[]) => void;

class ToastService {
  private toasts: ToastMessage[] = [];
  private listeners: Set<ToastListener> = new Set();

  subscribe(listener: ToastListener) {
    this.listeners.add(listener);
    listener(this.toasts);
    return () => this.listeners.delete(listener);
  }

  private notify() {
    this.listeners.forEach(listener => listener([...this.toasts]));
  }

  show(message: string, type: ToastType, duration = 5000) {
    // Avoid exact duplicate messages of same type
    if (this.toasts.some(t => t.message === message && t.type === type)) {
      return;
    }

    const id = Math.random().toString(36).substring(2, 9);
    this.toasts = [...this.toasts, { id, message, type }];
    this.notify();

    if (duration > 0) {
      setTimeout(() => this.remove(id), duration);
    }
    return id;
  }

  remove(id: string) {
    this.toasts = this.toasts.filter(t => t.id !== id);
    this.notify();
  }

  update(id: string, message: string, type?: ToastType) {
    this.toasts = this.toasts.map(t => t.id === id ? { ...t, message, type: type || t.type } : t);
    this.notify();
  }

  success(message: string, duration?: number) { return this.show(message, 'success', duration); }
  error(message: string, duration?: number) { return this.show(message, 'error', duration); }
  info(message: string, duration?: number) { return this.show(message, 'info', duration); }
  warning(message: string, duration?: number) { return this.show(message, 'warning', duration); }
  processing(message: string, duration = 0) { return this.show(message, 'processing', duration); } // 0 means no auto-dismiss
}

export const toast = new ToastService();
