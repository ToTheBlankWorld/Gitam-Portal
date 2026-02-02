"use client";

import { useState, useEffect } from "react";

interface CircleCursorProps {
  dotSize?: number;
  dotColor?: string;
  ringSize?: number;
  ringColor?: string;
  ringBorderWidth?: number;
  hoverScale?: number;
  clickScale?: number;
  animationDuration?: number;
  blendMode?: string;
  opacity?: number;
  hideOnMobile?: boolean;
}

export function CircleCursor({
  dotSize = 6,
  dotColor = "#ffffff",
  ringSize = 32,
  ringColor = "#ffffff",
  ringBorderWidth = 1,
  hoverScale = 1.5,
  clickScale = 0.75,
  animationDuration = 200,
  blendMode = "difference",
  opacity = 1,
  hideOnMobile = true,
}: CircleCursorProps = {}) {
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [hidden, setHidden] = useState(true);
  const [linkHovered, setLinkHovered] = useState(false);
  const [clicked, setClicked] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted) return;

    // Only show on desktop devices if hideOnMobile is enabled
    const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
    if (isMobile && hideOnMobile) return;

    // Hide default cursor
    document.body.style.cursor = "none";

    // Apply to all elements
    const styleElement = document.createElement("style");
    styleElement.innerHTML = `* { cursor: none !important; }`;
    document.head.appendChild(styleElement);

    const addEventListeners = () => {
      document.addEventListener("mousemove", onMouseMove);
      document.addEventListener("mouseenter", onMouseEnter);
      document.addEventListener("mouseleave", onMouseLeave);
      document.addEventListener("mousedown", onMouseDown);
      document.addEventListener("mouseup", onMouseUp);
    };

    const removeEventListeners = () => {
      document.removeEventListener("mousemove", onMouseMove);
      document.removeEventListener("mouseenter", onMouseEnter);
      document.removeEventListener("mouseleave", onMouseLeave);
      document.removeEventListener("mousedown", onMouseDown);
      document.removeEventListener("mouseup", onMouseUp);
    };

    const onMouseMove = (e: MouseEvent) => {
      setPosition({ x: e.clientX, y: e.clientY });
      setHidden(false);
    };

    const onMouseEnter = () => {
      setHidden(false);
    };

    const onMouseLeave = () => {
      setHidden(true);
    };

    const onMouseDown = () => {
      setClicked(true);
    };

    const onMouseUp = () => {
      setClicked(false);
    };

    // Check for link hover - updated to handle Framer's dynamic content
    const handleLinkHoverEvents = () => {
      const updateLinkHover = () => {
        document
          .querySelectorAll(
            'a, button, [data-framer-name*="button"], [role="button"]'
          )
          .forEach((el) => {
            el.addEventListener("mouseenter", () => setLinkHovered(true));
            el.addEventListener("mouseleave", () => setLinkHovered(false));
          });
      };

      updateLinkHover();

      // Re-run when DOM changes (for dynamic Framer content)
      const observer = new MutationObserver(updateLinkHover);
      observer.observe(document.body, {
        childList: true,
        subtree: true,
      });

      return () => observer.disconnect();
    };

    addEventListeners();
    const cleanupLinkEvents = handleLinkHoverEvents();

    return () => {
      removeEventListeners();
      cleanupLinkEvents?.();
      // Restore default cursor on cleanup
      document.body.style.cursor = "auto";
      styleElement.remove();
    };
  }, [mounted, hideOnMobile]);

  if (!mounted) return null;

  // Only show on desktop devices if hideOnMobile is enabled
  const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
  if (isMobile && hideOnMobile) return null;

  const currentScale = linkHovered ? hoverScale : clicked ? clickScale : 1;
  const transitionSpeed = `${animationDuration}ms`;

  return (
    <>
      {/* Dot */}
      <div
        style={{
          position: "fixed",
          left: 0,
          top: 0,
          width: `${dotSize}px`,
          height: `${dotSize}px`,
          backgroundColor: dotColor,
          borderRadius: "50%",
          transform: `translate(${position.x - dotSize / 2}px, ${
            position.y - dotSize / 2
          }px)`,
          pointerEvents: "none",
          zIndex: 10000,
          mixBlendMode: blendMode as any,
          opacity: hidden ? 0 : opacity,
          transition: `opacity ${transitionSpeed} ease`,
        }}
      />

      {/* Ring */}
      <div
        style={{
          position: "fixed",
          left: 0,
          top: 0,
          width: `${ringSize}px`,
          height: `${ringSize}px`,
          border: `${ringBorderWidth}px solid ${ringColor}`,
          borderRadius: "50%",
          transform: `translate(${position.x - ringSize / 2}px, ${
            position.y - ringSize / 2
          }px) scale(${currentScale})`,
          pointerEvents: "none",
          zIndex: 9999,
          mixBlendMode: blendMode as any,
          opacity: hidden ? 0 : opacity,
          transition: `all ${transitionSpeed} ease`,
          backgroundColor: "transparent",
        }}
      />
    </>
  );
}
