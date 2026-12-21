"use client";

import React, { useRef, useState, useCallback, useEffect } from "react";
import {
  motion,
  useSpring,
  useTransform,
  useReducedMotion,
  type SpringOptions,
} from "motion/react";
import { cn } from "@/lib/utils";

/**
 * Adapted from 21st.dev Motion Primitives Spotlight (ibelick/spotlight, id 1500),
 * upgraded to motion/react with clean listener teardown and reduced-motion support.
 */
interface SpotlightProps {
  className?: string;
  size?: number;
  springOptions?: SpringOptions;
}

export function Spotlight({
  className,
  size = 200,
  springOptions = { bounce: 0, duration: 0.25 },
}: SpotlightProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [isHovered, setIsHovered] = useState(false);
  const [parentElement, setParentElement] = useState<HTMLElement | null>(null);
  const shouldReduceMotion = useReducedMotion();

  const mouseX = useSpring(0, springOptions);
  const mouseY = useSpring(0, springOptions);

  const spotlightLeft = useTransform(mouseX, (x) => `${x - size / 2}px`);
  const spotlightTop = useTransform(mouseY, (y) => `${y - size / 2}px`);

  useEffect(() => {
    if (containerRef.current?.parentElement) {
      setParentElement(containerRef.current.parentElement);
    }
  }, []);

  const handleMouseMove = useCallback(
    (event: MouseEvent) => {
      if (!parentElement) return;
      const { left, top } = parentElement.getBoundingClientRect();
      mouseX.set(event.clientX - left);
      mouseY.set(event.clientY - top);
    },
    [mouseX, mouseY, parentElement]
  );

  useEffect(() => {
    if (!parentElement || shouldReduceMotion) return;

    const handleEnter = () => setIsHovered(true);
    const handleLeave = () => setIsHovered(false);

    parentElement.addEventListener("mousemove", handleMouseMove);
    parentElement.addEventListener("mouseenter", handleEnter);
    parentElement.addEventListener("mouseleave", handleLeave);

    return () => {
      parentElement.removeEventListener("mousemove", handleMouseMove);
      parentElement.removeEventListener("mouseenter", handleEnter);
      parentElement.removeEventListener("mouseleave", handleLeave);
    };
  }, [parentElement, handleMouseMove, shouldReduceMotion]);

  if (shouldReduceMotion) return null;

  return (
    <motion.div
      ref={containerRef}
      aria-hidden="true"
      className={cn(
        "pointer-events-none absolute rounded-full bg-[radial-gradient(circle_at_center,var(--tw-gradient-stops),transparent_78%)] blur-xl transition-opacity duration-200",
        "from-emerald-500/20 via-emerald-400/10 to-transparent dark:from-emerald-400/25 dark:via-emerald-500/10",
        isHovered ? "opacity-100" : "opacity-0",
        className
      )}
      style={{
        width: size,
        height: size,
        left: spotlightLeft,
        top: spotlightTop,
      }}
    />
  );
}
