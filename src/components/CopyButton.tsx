import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Check, Copy } from "lucide-react";

export type CopyButtonProps = {
  value: string;
  label?: string;
  copiedLabel?: string;
  ariaLabel?: string;
  className?: string;
  onCopy?: (value: string) => void;
};

async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback below
    }
  }
  if (typeof document === "undefined") return false;
  try {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    textarea.style.pointerEvents = "none";
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export function CopyButton({
  value,
  label = "Copy",
  copiedLabel = "Copied",
  ariaLabel,
  className = "",
  onCopy,
}: CopyButtonProps) {
  const prefersReduced = useReducedMotion();
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  async function handleCopy() {
    const success = await copyTextToClipboard(value);
    if (!success) return;

    setCopied(true);
    onCopy?.(value);

    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
    }
    timerRef.current = window.setTimeout(() => {
      setCopied(false);
      timerRef.current = null;
    }, 2000);
  }

  return (
    <button
      type="button"
      className={`copy-btn ${className}`.trim()}
      data-copied={copied ? "true" : "false"}
      aria-label={copied ? `${copiedLabel} to clipboard` : ariaLabel ?? `${label} ${value}`}
      onClick={handleCopy}
    >
      <span className="copy-btn-swap" aria-hidden="true">
        <AnimatePresence mode="wait" initial={false}>
          {copied ? (
            <motion.span
              key="copied"
              className="copy-btn-state copy-btn-state-copied"
              initial={
                prefersReduced
                  ? { opacity: 1 }
                  : { opacity: 0, scale: 0.9, filter: "blur(4px)" }
              }
              animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
              exit={
                prefersReduced
                  ? { opacity: 0 }
                  : { opacity: 0, scale: 0.9, filter: "blur(4px)" }
              }
              transition={prefersReduced ? { duration: 0 } : { duration: 0.16, ease: "easeOut" }}
            >
              <Check size={14} strokeWidth={2.2} />
              <span>{copiedLabel}</span>
            </motion.span>
          ) : (
            <motion.span
              key="copy"
              className="copy-btn-state"
              initial={
                prefersReduced
                  ? { opacity: 1 }
                  : { opacity: 0, scale: 0.9, filter: "blur(4px)" }
              }
              animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
              exit={
                prefersReduced
                  ? { opacity: 0 }
                  : { opacity: 0, scale: 0.9, filter: "blur(4px)" }
              }
              transition={prefersReduced ? { duration: 0 } : { duration: 0.16, ease: "easeOut" }}
            >
              <Copy size={14} strokeWidth={1.85} />
              <span>{label}</span>
            </motion.span>
          )}
        </AnimatePresence>
      </span>
      <span className="copy-btn-sr sr-only" role="status" aria-live="polite">
        {copied ? `${copiedLabel} ${value} to clipboard.` : ""}
      </span>
    </button>
  );
}
