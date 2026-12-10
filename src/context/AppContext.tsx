import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { fetchNotifications, fetchUsers, User } from '../api/client';

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  tone: 'success' | 'info' | 'warning' | 'error';
}

interface AppContextValue {
  users: User[];
  activeUser: User | null;
  setActiveUserId: (id: number) => void;
  refreshUsers: () => Promise<void>;
  unreadCount: number;
  refreshUnreadCount: () => Promise<void>;
  toasts: ToastMessage[];
  addToast: (toast: Omit<ToastMessage, 'id'>) => void;
  dismissToast: (id: string) => void;
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [users, setUsers] = useState<User[]>([]);
  const [activeUserId, setActiveUserIdState] = useState<number>(() => {
    const saved = localStorage.getItem('detective_active_user_id');
    return saved ? Number(saved) : 1;
  });
  const [unreadCount, setUnreadCount] = useState(0);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const addToast = useCallback((toast: Omit<ToastMessage, 'id'>) => {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev, { ...toast, id }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const refreshUsers = useCallback(async () => {
    try {
      const list = await fetchUsers();
      setUsers(list);
      if (list.length > 0 && !list.some((u) => u.id === activeUserId)) {
        setActiveUserIdState(list[0].id);
      }
    } catch {
      // Handled silently on initial boot
    }
  }, [activeUserId]);

  const refreshUnreadCount = useCallback(async () => {
    try {
      const list = await fetchNotifications();
      setUnreadCount(list.filter((n) => n.is_read === 0).length);
    } catch {
      // Ignore transient load failures
    }
  }, []);

  const setActiveUserId = useCallback((id: number) => {
    setActiveUserIdState(id);
    localStorage.setItem('detective_active_user_id', String(id));
  }, []);

  useEffect(() => {
    refreshUsers();
    refreshUnreadCount();
  }, [refreshUsers, refreshUnreadCount]);

  const activeUser = users.find((u) => u.id === activeUserId) || users[0] || null;

  return (
    <AppContext.Provider
      value={{
        users,
        activeUser,
        setActiveUserId,
        refreshUsers,
        unreadCount,
        refreshUnreadCount,
        toasts,
        addToast,
        dismissToast,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useAppContext(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useAppContext must be used inside AppProvider');
  }
  return ctx;
}
