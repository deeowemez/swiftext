import { useEffect, useRef, useState } from "react";

interface IcontipButtonProps {
  icon: string;
  altText?: string;
  tooltipText: string;
  className?: string;
  iconSize: string;
  onClick?: () => void;
  pressed?: boolean;
  disabled?: boolean;
  direction?: "top" | "bottom" | "left" | "right";
}

const tooltipClasses = {
  top: "bottom-full left-1/2 -translate-x-1/2 mb-2",
  bottom: "top-full left-1/2 -translate-x-1/2 mt-2",
  left: "right-full top-1/2 -translate-y-1/2 mr-2",
  right: "left-full top-1/2 -translate-y-1/2 ml-2",
};

// An icon with a tooltip. With an onClick it is a real, keyboard-accessible button
// (named by its tooltip text); without one it is just a labelled icon.
const IcontipButton = ({
  icon,
  tooltipText,
  className = "",
  iconSize,
  onClick,
  pressed,
  disabled,
  direction = "top",
}: IcontipButtonProps) => {
  const [showTooltip, setShowTooltip] = useState(false);
  const timeout = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timeout.current) clearTimeout(timeout.current);
    },
    [],
  );

  const show = (delay: number) => {
    if (timeout.current) clearTimeout(timeout.current);
    timeout.current = setTimeout(() => setShowTooltip(true), delay);
  };
  const hide = () => {
    if (timeout.current) clearTimeout(timeout.current);
    setShowTooltip(false);
  };

  const tooltip = showTooltip && (
    <span
      role="tooltip"
      className={`pointer-events-none absolute z-30 whitespace-nowrap rounded bg-[#2c3e50] px-2 py-1 text-xs text-white ${tooltipClasses[direction]}`}
    >
      {tooltipText}
    </span>
  );

  if (!onClick) {
    return (
      <span className="relative inline-flex" onMouseEnter={() => show(400)} onMouseLeave={hide}>
        <span className={className}>
          <img src={icon} alt="" className={iconSize} />
          <span className="sr-only">{tooltipText}</span>
        </span>
        {tooltip}
      </span>
    );
  }

  return (
    <span className="relative inline-flex" onMouseEnter={() => show(400)} onMouseLeave={hide}>
      <button
        type="button"
        aria-label={tooltipText}
        aria-pressed={pressed}
        disabled={disabled}
        onFocus={() => show(0)}
        onBlur={hide}
        onClick={() => {
          hide();
          onClick();
        }}
        className={`${className} disabled:cursor-not-allowed disabled:opacity-50`}
      >
        <img src={icon} alt="" className={iconSize} />
      </button>
      {tooltip}
    </span>
  );
};

export default IcontipButton;
