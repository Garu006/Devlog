import { useId, useState, type ReactNode } from "react";
import styles from "./AnimatedDisclosure.module.css";

type Props = {
  label: string;
  openLabel?: string;
  className: string;
  panelClassName?: string;
  children: (close: () => void) => ReactNode;
};

export default function AnimatedDisclosure({
  label,
  openLabel = label,
  className,
  panelClassName,
  children,
}: Props) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const triggerId = `${panelId}-trigger`;
  const panelClasses = panelClassName ? `${styles.panel} ${panelClassName}` : styles.panel;

  function close() {
    setOpen(false);
    document.getElementById(triggerId)?.focus();
  }

  return (
    <div className={className}>
      <button
        id={triggerId}
        className={styles.trigger}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((current) => !current)}
      >
        {open ? openLabel : label}
      </button>

      <div id={panelId} className={panelClasses} inert={!open}>
        <div className={styles.content}>{children(close)}</div>
      </div>
    </div>
  );
}