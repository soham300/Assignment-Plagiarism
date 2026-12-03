import { createContext, useCallback, useContext, useRef, useState } from "react";

const NotificationContext = createContext(null);

export function NotificationProvider({ children }) {
  const [toast, setToast] = useState({ visible: false, message: "" });
  const toastTimerRef = useRef(null);

  const [alertState, setAlertState] = useState({
    open: false,
    message: "",
    type: "info",
    resolver: null,
  });

  const showToast = useCallback((message, duration = 2800) => {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    setToast({ visible: true, message });
    toastTimerRef.current = setTimeout(() => {
      setToast((prev) => ({ ...prev, visible: false }));
    }, duration);
  }, []);

  const showCustomAlert = useCallback((message, type = "info") => {
    return new Promise((resolve) => {
      setAlertState({
        open: true,
        message,
        type,
        resolver: resolve,
      });
    });
  }, []);

  const closeAlert = useCallback(() => {
    setAlertState((prev) => {
      if (prev.resolver) {
        prev.resolver();
      }
      return { open: false, message: "", type: "info", resolver: null };
    });
  }, []);

  return (
    <NotificationContext.Provider
      value={{
        toast,
        showToast,
        alertState,
        showCustomAlert,
        closeAlert,
      }}
    >
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotification() {
  const ctx = useContext(NotificationContext);
  if (!ctx) {
    throw new Error("useNotification must be used inside NotificationProvider");
  }
  return ctx;
}
