import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";
import { useToast } from "../../context/ToastContext";

const ICONS = {
  success: CheckCircle2,
  error: AlertCircle,
  info: Info,
};

export default function ToastContainer() {
  const { toasts, removeToast } = useToast();

  if (toasts.length === 0) return null;

  return (
    <div className="cb-toast-container" role="status" aria-live="polite">
      {toasts.map((toast) => {
        const Icon = ICONS[toast.type] || Info;
        return (
          <div key={toast.id} className={`cb-toast cb-toast-${toast.type}`}>
            <Icon size={18} />
            <span className="cb-toast-msg">{toast.message}</span>
            <button
              type="button"
              className="cb-toast-close"
              onClick={() => removeToast(toast.id)}
              aria-label="Close notification"
            >
              <X size={15} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
