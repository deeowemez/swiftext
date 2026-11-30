import { useEffect } from "react";

export interface ToastMessage {
  kind: "success" | "error" | "info";
  text: string;
}

const COLOURS = {
  success: "bg-green-600",
  error: "bg-red-600",
  info: "bg-gray-700",
};

// A short status message at the top of the screen that hides itself.
const Toast = ({
  message,
  onDone,
  duration = 3000,
}: {
  message: ToastMessage | null;
  onDone: () => void;
  duration?: number;
}) => {
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(onDone, duration);
    return () => clearTimeout(timer);
  }, [message, onDone, duration]);

  if (!message) return null;
  return (
    <div
      role={message.kind === "error" ? "alert" : "status"}
      className={`fixed left-1/2 top-6 z-50 -translate-x-1/2 rounded px-4 py-2 font-sserif text-sm text-white shadow-md ${COLOURS[message.kind]}`}
    >
      {message.text}
    </div>
  );
};

export default Toast;
