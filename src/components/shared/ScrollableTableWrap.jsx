import React, { useCallback, useEffect, useRef, useState } from "react";

/**
 * Wraps wide tables with a synchronized top scrollbar, left/right step buttons,
 * and wheel-to-horizontal-scroll support so horizontal overflow is always easy
 * to discover and scroll on any screen size.
 */
export default function ScrollableTableWrap({ children }) {
  const wrapRef = useRef(null);
  const trackRef = useRef(null);
  const syncingRef = useRef(false);
  const [metrics, setMetrics] = useState({
    hasOverflow: false,
    scrollWidth: 0,
    scrollLeft: 0,
    canScrollLeft: false,
    canScrollRight: false,
  });

  const measure = useCallback(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    const scrollWidth = wrap.scrollWidth;
    const clientWidth = wrap.clientWidth;
    const scrollLeft = wrap.scrollLeft;
    const hasOverflow = scrollWidth - clientWidth > 2;
    setMetrics({
      hasOverflow,
      scrollWidth,
      scrollLeft,
      canScrollLeft: scrollLeft > 2,
      canScrollRight: scrollLeft + clientWidth < scrollWidth - 2,
    });
  }, []);

  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return undefined;

    measure();
    const resizeObserver = new ResizeObserver(measure);
    resizeObserver.observe(wrap);
    if (wrap.firstElementChild) resizeObserver.observe(wrap.firstElementChild);

    const mutationObserver = new MutationObserver(measure);
    mutationObserver.observe(wrap, { childList: true, subtree: true });

    window.addEventListener("resize", measure);
    return () => {
      resizeObserver.disconnect();
      mutationObserver.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [measure]);

  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return undefined;

    const handleWrapWheel = (event) => {
      if (wrap.scrollWidth <= wrap.clientWidth) return;
      if (event.shiftKey && event.deltaY !== 0) {
        event.preventDefault();
        wrap.scrollLeft += event.deltaY;
      } else if (Math.abs(event.deltaX) > Math.abs(event.deltaY) && event.deltaX !== 0) {
        wrap.scrollLeft += event.deltaX;
      }
    };

    wrap.addEventListener("wheel", handleWrapWheel, { passive: false });
    return () => wrap.removeEventListener("wheel", handleWrapWheel);
  }, []);

  useEffect(() => {
    const track = trackRef.current;
    const wrap = wrapRef.current;
    if (!track || !wrap || !metrics.hasOverflow) return undefined;

    const handleTrackWheel = (event) => {
      const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
      if (delta === 0) return;
      event.preventDefault();
      wrap.scrollLeft += delta;
    };

    track.addEventListener("wheel", handleTrackWheel, { passive: false });
    return () => track.removeEventListener("wheel", handleTrackWheel);
  }, [metrics.hasOverflow]);

  const handleWrapScroll = () => {
    const wrap = wrapRef.current;
    const track = trackRef.current;
    if (!wrap) return;
    if (!syncingRef.current && track) {
      syncingRef.current = true;
      track.scrollLeft = wrap.scrollLeft;
      requestAnimationFrame(() => {
        syncingRef.current = false;
      });
    }
    measure();
  };

  const handleTrackScroll = () => {
    const wrap = wrapRef.current;
    const track = trackRef.current;
    if (!wrap || !track || syncingRef.current) return;
    syncingRef.current = true;
    wrap.scrollLeft = track.scrollLeft;
    measure();
    requestAnimationFrame(() => {
      syncingRef.current = false;
    });
  };

  const stepScroll = (direction) => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    wrap.scrollBy({ left: direction * Math.max(240, Math.round(wrap.clientWidth * 0.55)), behavior: "smooth" });
  };

  return (
    <div className="hscroll-container">
      {metrics.hasOverflow && (
        <div className="hscroll-bar" role="region" aria-label="Horizontal table scroll controls">
          <button
            type="button"
            className="hscroll-btn"
            aria-label="Scroll table left"
            disabled={!metrics.canScrollLeft}
            onClick={() => stepScroll(-1)}
          >
            ‹
          </button>
          <div
            ref={trackRef}
            className="hscroll-track"
            onScroll={handleTrackScroll}
            title="Geser atau putar scroll wheel untuk menggulir tabel ke kiri/kanan"
          >
            <div className="hscroll-spacer" style={{ width: `${metrics.scrollWidth}px` }} />
          </div>
          <button
            type="button"
            className="hscroll-btn"
            aria-label="Scroll table right"
            disabled={!metrics.canScrollRight}
            onClick={() => stepScroll(1)}
          >
            ›
          </button>
        </div>
      )}
      <div ref={wrapRef} className="ad-tablewrap" onScroll={handleWrapScroll}>
        {children}
      </div>
    </div>
  );
}
