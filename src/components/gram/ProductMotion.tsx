import { useEffect, useRef, useState } from 'react';

export function ProductMotion({ src, poster, name }: { src: string; poster: string; name: string }) {
  const video = useRef<HTMLVideoElement>(null);
  const [staticImage, setStaticImage] = useState(false);
  useEffect(() => {
    const element = video.current;
    if (!element) return;
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    let visible = false;
    const update = () => {
      setStaticImage(preference.matches);
      if (visible && !preference.matches && document.visibilityState === 'visible') void element.play().catch(() => {});
      else element.pause();
    };
    const observer = new IntersectionObserver(([entry]) => { visible = entry?.isIntersecting ?? false; update(); }, { threshold: 0.2 });
    observer.observe(element);
    document.addEventListener('visibilitychange', update);
    preference.addEventListener('change', update);
    update();
    return () => { observer.disconnect(); element.pause(); document.removeEventListener('visibilitychange', update); preference.removeEventListener('change', update); };
  }, []);
  return <div className="relative overflow-hidden"><video ref={video} className="shop-media" src={src} poster={poster} aria-label={name} muted loop playsInline preload="metadata" onError={() => setStaticImage(true)}/>{staticImage && <img src={poster} alt={name} className="shop-media absolute inset-0"/>}</div>;
}