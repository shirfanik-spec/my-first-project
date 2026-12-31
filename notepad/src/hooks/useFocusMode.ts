import { useCallback, useEffect, useRef, useState } from 'react';

interface UseFocusModeOptions {
  onFullscreenError?: (message: string) => void;
}

export function useFocusMode(options?: UseFocusModeOptions) {
  const [isFocusMode, setIsFocusMode] = useState(false);
  const [isBrowserFullscreen, setIsBrowserFullscreen] = useState(false);
  const [chromeVisible, setChromeVisible] = useState(true);
  const hideTimerRef = useRef<number | null>(null);
  const hoveringChromeRef = useRef(false);

  const clearHideTimer = useCallback(() => {
    if (hideTimerRef.current) {
      window.clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
  }, []);

  const scheduleHide = useCallback(
    (delay = 3200) => {
      clearHideTimer();
      hideTimerRef.current = window.setTimeout(() => {
        if (!hoveringChromeRef.current) {
          setChromeVisible(false);
        }
      }, delay);
    },
    [clearHideTimer]
  );

  const revealChrome = useCallback(() => {
    setChromeVisible(true);
    scheduleHide(3200);
  }, [scheduleHide]);

  const hideChromeNow = useCallback(() => {
    if (hoveringChromeRef.current) return;
    clearHideTimer();
    setChromeVisible(false);
  }, [clearHideTimer]);

  const setChromeHover = useCallback(
    (hovering: boolean) => {
      hoveringChromeRef.current = hovering;
      if (hovering) {
        clearHideTimer();
        setChromeVisible(true);
      } else if (isFocusMode) {
        scheduleHide(2600);
      }
    },
    [clearHideTimer, isFocusMode, scheduleHide]
  );

  const exitFullscreenSafe = useCallback(async () => {
    if (document.fullscreenElement) {
      try {
        await document.exitFullscreen();
      } catch {
        // ignore
      }
    }
  }, []);

  const enterFocus = useCallback(
    async (withBrowserFullscreen = false) => {
      setIsFocusMode(true);
      setChromeVisible(true);
      scheduleHide(3500);

      if (withBrowserFullscreen) {
        const el = document.documentElement;
        if (el.requestFullscreen) {
          try {
            await el.requestFullscreen();
          } catch {
            options?.onFullscreenError?.(
              'Entered Focus Mode (browser blocked true fullscreen).'
            );
          }
        } else {
          options?.onFullscreenError?.(
            'Entered Focus Mode (true fullscreen is not supported here).'
          );
        }
      }
    },
    [options, scheduleHide]
  );

  const exitFocus = useCallback(async () => {
    clearHideTimer();
    setIsFocusMode(false);
    setChromeVisible(true);
    await exitFullscreenSafe();
  }, [clearHideTimer, exitFullscreenSafe]);

  const toggleFocus = useCallback(() => {
    if (isFocusMode) {
      void exitFocus();
    } else {
      void enterFocus(false);
    }
  }, [enterFocus, exitFocus, isFocusMode]);

  const toggleBrowserFullscreen = useCallback(async () => {
    if (document.fullscreenElement) {
      await exitFullscreenSafe();
    } else {
      await enterFocus(true);
    }
  }, [enterFocus, exitFullscreenSafe]);

  // Sync with browser fullscreenchange (e.g. pressing Esc in native fullscreen)
  useEffect(() => {
    const onFsChange = () => {
      const active = Boolean(document.fullscreenElement);
      setIsBrowserFullscreen(active);
      if (!active && isBrowserFullscreen && isFocusMode) {
        // Esc exited native fullscreen — also leave Focus Mode for clean UX
        setIsFocusMode(false);
        setChromeVisible(true);
        clearHideTimer();
      }
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, [clearHideTimer, isBrowserFullscreen, isFocusMode]);

  // Global keyboard shortcuts: Ctrl+Shift+F / Cmd+Shift+F to toggle, Esc to exit
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        toggleFocus();
      } else if (e.key === 'Escape' && isFocusMode) {
        e.preventDefault();
        void exitFocus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [exitFocus, isFocusMode, toggleFocus]);

  useEffect(() => {
    return () => clearHideTimer();
  }, [clearHideTimer]);

  return {
    isFocusMode,
    isBrowserFullscreen,
    chromeVisible,
    enterFocus,
    exitFocus,
    toggleFocus,
    toggleBrowserFullscreen,
    revealChrome,
    hideChromeNow,
    setChromeHover,
  };
}
