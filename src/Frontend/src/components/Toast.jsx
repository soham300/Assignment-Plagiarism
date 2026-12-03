import { useNotification } from "../context/NotificationContext";
import { Icon } from "./Icons";

export function Toast() {
  const { toast } = useNotification();

  return (
    <div className={`toast${toast.visible ? " show" : ""}`} role="status" aria-live="polite">
      <Icon name="info" />
      <span>{toast.message}</span>
    </div>
  );
}
