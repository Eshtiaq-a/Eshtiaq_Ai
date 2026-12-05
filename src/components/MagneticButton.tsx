import { useRef } from "react";
import { motion, useMotionValue, useSpring, useReducedMotion } from "motion/react";

type MagneticAnchorProps = {
  children: React.ReactNode;
  className?: string;
  href: string;
  target?: string;
  rel?: string;
};

/** Subtle magnetic pull on pointer move — polished portfolio microinteraction. */
export function MagneticAnchor({ children, className = "", href, target, rel }: MagneticAnchorProps) {
  const ref = useRef<HTMLAnchorElement>(null);
  const reduceMotion = useReducedMotion();
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const springX = useSpring(x, { stiffness: 320, damping: 24, mass: 0.35 });
  const springY = useSpring(y, { stiffness: 320, damping: 24, mass: 0.35 });

  function onMove(event: React.MouseEvent) {
    if (reduceMotion || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    x.set((event.clientX - (rect.left + rect.width / 2)) * 0.2);
    y.set((event.clientY - (rect.top + rect.height / 2)) * 0.2);
  }

  return (
    <motion.a
      ref={ref}
      className={className}
      href={href}
      target={target}
      rel={rel}
      style={{ x: springX, y: springY }}
      onMouseMove={onMove}
      onMouseLeave={() => {
        x.set(0);
        y.set(0);
      }}
      whileTap={reduceMotion ? undefined : { scale: 0.97 }}
    >
      {children}
    </motion.a>
  );
}
