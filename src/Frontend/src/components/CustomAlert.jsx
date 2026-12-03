import { useEffect } from "react";
import { useNotification } from "../context/NotificationContext";

const ALERT_ICONS = {
  success: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="20 6 9 17 4 12" />
    </svg>
  ),
  error: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" />
      <line x1="15" y1="9" x2="9" y2="15" />
      <line x1="9" y1="9" x2="15" y2="15" />
    </svg>
  ),
  warning: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
      <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
      <line x1="12" y1="9" x2="12" y2="13" />
      <line x1="12" y1="17" x2="12.01" y2="17" />
    </svg>
  ),
  info: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" />
      <line x1="12" y1="16" x2="12" y2="12" />
      <line x1="12" y1="8" x2="12.01" y2="8" />
    </svg>
  ),
};

const TITLES = {
  success: "Success",
  error: "Error",
  warning: "Warning",
  info: "Notice",
};

export function CustomAlert() {
  const { alertState, closeAlert } = useNotification();

  useEffect(() => {
    if (!alertState.open) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape" || e.key === "Enter") {
        closeAlert();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [alertState.open, closeAlert]);

  if (!alertState.open) return null;

  return (
    <div
      className="custom-alert-overlay active"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="customAlertTitle"
      onClick={(e) => {
        if (e.target === e.currentTarget) closeAlert();
      }}
    >
      <div className={`custom-alert-box type-${alertState.type}`}>
        <div className="custom-alert-icon">{ALERT_ICONS[alertState.type] || ALERT_ICONS.info}</div>
        <h3 className="custom-alert-title" id="customAlertTitle">
          {TITLES[alertState.type] || "Notice"}
        </h3>
        <p className="custom-alert-message">{alertState.message}</p>
        <button type="button" className="custom-alert-btn" onClick={closeAlert} autoFocus>
          OK
        </button>
      </div>
    </div>
  );
}
