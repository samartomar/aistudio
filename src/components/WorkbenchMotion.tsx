import { useEffect, useRef, useState, type ReactNode } from 'react';
import { mountWorkbenchBook } from '../approved/book.js';
import { mount as mountScene } from '../approved/scene.js';
import type { RoleId } from '../types/workbench';
import { Icon } from './UiPrimitives';
import './WorkbenchMotion.css';

const motionKey = 'aih-workbench-motion-paused';

interface WorkbenchMotionProps {
  theme: 'dark' | 'light';
  role: RoleId;
  title: string;
  children: ReactNode;
}

export function WorkbenchMotion({ theme, role, title, children }: WorkbenchMotionProps) {
  const foreground = useRef<HTMLCanvasElement>(null);
  const ambient = useRef<HTMLCanvasElement>(null);
  const renderer = useRef<ReturnType<typeof mountScene> | ReturnType<typeof mountWorkbenchBook> | null>(null);
  const [paused, setPaused] = useState(() => {
    try {
      return localStorage.getItem(motionKey) === 'true';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const canvas = foreground.current;
    if (!canvas) return;

    const handle = theme === 'light'
      ? mountWorkbenchBook(canvas)
      : mountScene(canvas, ambient.current);
    renderer.current = handle;

    return () => {
      handle.destroy();
      renderer.current = null;
    };
  }, [theme]);

  useEffect(() => {
    const handle = renderer.current;
    handle?.setPaused(paused);
    if (theme === 'light') {
      // A negative index leaves the step number off the Overview book cover.
      handle?.setStep(-1, role, { title });
    } else {
      handle?.setStep(0, role, { title });
    }
  }, [theme, role, title, paused]);

  function toggleMotion() {
    const next = !paused;
    setPaused(next);
    try {
      localStorage.setItem(motionKey, String(next));
    } catch {
      // The current view can still pause when browser storage is unavailable.
    }
  }

  const motionLabel = paused ? 'Play background motion' : 'Pause background motion';

  return (
    <section className="workbench-motion" data-theme={theme} aria-labelledby="overview-title">
      {theme === 'dark' && <canvas ref={ambient} className="workbench-motion__ambient" aria-hidden="true" />}
      <div className="workbench-motion__layout">
        <div className="workbench-motion__copy">{children}</div>
        <div className="workbench-motion__diagram">
          <canvas key={theme} ref={foreground} className="workbench-motion__foreground" aria-hidden="true" />
          <button
            type="button"
            className="workbench-motion__control"
            aria-label={motionLabel}
            title={motionLabel}
            onClick={toggleMotion}
          >
            <Icon name={paused ? 'wb:play' : 'wb:pause'} className="size-[13px]" />
          </button>
        </div>
      </div>
    </section>
  );
}
