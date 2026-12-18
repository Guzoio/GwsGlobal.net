import React from 'react';
import { motion } from 'motion/react';

export type PageTransitionDirection = 'forward' | 'back';

interface PageTransitionProps {
  direction?: PageTransitionDirection;
  className?: string;
  children: React.ReactNode;
}

const EASE_ENTER: [number, number, number, number] = [0.22, 1, 0.36, 1];
const EASE_EXIT: [number, number, number, number] = [0.4, 0, 1, 1];

/**
 * Wrapper reutilizável para transições suaves entre páginas/abas.
 * Remove `transform` ao finalizar (`transitionEnd`) para não interferir em
 * modais `position: fixed` renderizados dentro das páginas.
 */
export const PageTransition: React.FC<PageTransitionProps> = ({
  direction = 'forward',
  className,
  children,
}) => {
  const yEnter = direction === 'forward' ? 14 : -12;
  const yExit = direction === 'forward' ? -8 : 8;

  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: yEnter }}
      animate={{
        opacity: 1,
        y: 0,
        transition: { duration: 0.28, ease: EASE_ENTER },
        transitionEnd: { transform: 'none' },
      }}
      exit={{
        opacity: 0,
        y: yExit,
        transition: { duration: 0.14, ease: EASE_EXIT },
      }}
    >
      {children}
    </motion.div>
  );
};
