'use client'

import { motion, useReducedMotion } from 'framer-motion'
import { usePathname } from 'next/navigation'
import { type ReactNode } from 'react'
import { useAppSettings } from '@/hooks/use-app-settings'

/** Smooth page transition (admin toggle + reduced-motion safe). */
export function PageTransition({ children }: { children: ReactNode }) {
  const pathname = usePathname()
  const reduce = useReducedMotion()
  const settings = useAppSettings()
  if (reduce || settings.enablePageTransition === false || settings.enableAnimations === false) {
    return <>{children}</>
  }
  return (
    <motion.div
      key={pathname}
      initial={{ opacity: 0, y: 14, filter: 'blur(4px)' }}
      animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
      transition={{ type: 'spring', damping: 28, stiffness: 260, mass: 0.9 }}
    >
      {children}
    </motion.div>
  )
}
