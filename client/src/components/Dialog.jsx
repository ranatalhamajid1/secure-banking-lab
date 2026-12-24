import { useEffect, useRef } from 'react';

/** The browser's own dialog: focus stays inside it, Escape closes it, focus returns after. */
export default function Dialog({ title, onClose, children }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog ref={ref} aria-label={title} onCancel={(e) => { e.preventDefault(); onClose(); }}
      onClick={(e) => { if (e.target === ref.current) onClose(); }}>
      <div className="stack">
        <h2 style={{ fontSize: '1.6rem' }}>{title}</h2>
        {children}
      </div>
    </dialog>
  );
}
