import { useEffect, useRef, useState } from 'react';
import { SWIPE_THRESHOLD_PX, classifySwipe, isTapGesture } from '../lib/gamification.js';

// Reusable Tinder-style swipe card using native Pointer Events (touch + mouse).
export default function SwipeCard({
  onSwipe,
  onTap,
  rightLabel = '알았어요!',
  leftLabel = '다시 학습',
  forcedExit = null,
  disabled = false,
  className = '',
  children,
}) {
  const startRef = useRef(null);
  const committedRef = useRef(false);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const [exiting, setExiting] = useState(null);

  useEffect(() => {
    if (!forcedExit || committedRef.current) return;
    committedRef.current = true;
    setExiting(forcedExit);
  }, [forcedExit]);

  function onPointerDown(e) {
    if (disabled || exiting || committedRef.current) return;
    if (e.button !== undefined && e.button !== 0) return;
    // Allow interactive buttons inside the card (e.g. TTS speaker) to work normally.
    if (e.target.closest('button, a, input, select')) return;

    startRef.current = { x: e.clientX, y: e.clientY, pointerId: e.pointerId };
    setDragging(true);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Some synthetic environments don't support pointer capture.
    }
  }

  function onPointerMove(e) {
    if (!startRef.current || !dragging || exiting) return;
    const dx = e.clientX - startRef.current.x;
    const dy = (e.clientY - startRef.current.y) * 0.28;
    setOffset({ x: dx, y: dy });
  }

  function finishPointer(e, cancelled = false) {
    if (!startRef.current) return;
    const rawDx = e.clientX - startRef.current.x;
    const rawDy = e.clientY - startRef.current.y;
    const pointerId = startRef.current.pointerId;
    startRef.current = null;
    setDragging(false);

    try {
      e.currentTarget.releasePointerCapture(pointerId);
    } catch {
      // Ignore if already released.
    }

    if (cancelled) {
      setOffset({ x: 0, y: 0 });
      return;
    }

    const dir = classifySwipe(rawDx, SWIPE_THRESHOLD_PX);
    if (dir && !committedRef.current) {
      committedRef.current = true;
      setExiting(dir);
      window.setTimeout(() => {
        onSwipe?.(dir);
      }, 210);
      return;
    }

    setOffset({ x: 0, y: 0 });
    if (isTapGesture(rawDx, rawDy)) {
      onTap?.();
    }
  }

  const activeDir = exiting || (offset.x > 16 ? 'right' : offset.x < -16 ? 'left' : null);
  const progress = exiting
    ? 1
    : Math.min(1, Math.max(0, (Math.abs(offset.x) - 16) / (SWIPE_THRESHOLD_PX - 16)));

  let transform = `translate3d(${offset.x}px, ${offset.y}px, 0) rotate(${offset.x * 0.045}deg)`;
  if (exiting === 'right') {
    transform = 'translate3d(135%, -18px, 0) rotate(18deg)';
  } else if (exiting === 'left') {
    transform = 'translate3d(-135%, -18px, 0) rotate(-18deg)';
  }

  const tintClass =
    activeDir === 'right' ? 'tint-right' : activeDir === 'left' ? 'tint-left' : '';

  return (
    <div
      className={`swipe-card ${dragging ? 'is-dragging' : ''} ${exiting ? 'is-exiting' : ''} ${tintClass} ${className}`.trim()}
      style={{
        transform,
        '--swipe-progress': progress.toFixed(3),
      }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={(e) => finishPointer(e, false)}
      onPointerCancel={(e) => finishPointer(e, true)}
      role="region"
      aria-label="스와이프 학습 카드"
    >
      <div
        className="swipe-stamp stamp-right"
        style={{ opacity: activeDir === 'right' ? progress : 0 }}
        aria-hidden="true"
      >
        {rightLabel}
      </div>
      <div
        className="swipe-stamp stamp-left"
        style={{ opacity: activeDir === 'left' ? progress : 0 }}
        aria-hidden="true"
      >
        {leftLabel}
      </div>
      {children}
    </div>
  );
}
