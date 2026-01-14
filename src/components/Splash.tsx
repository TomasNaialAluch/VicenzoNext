'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

export default function Splash() {
  const router = useRouter();
  const [mounted, setMounted] = useState(false);
  const [visible, setVisible] = useState(true);
  const [hiding, setHiding] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted || !visible) return null;

  const handleDismiss = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (hiding) return; // Evitar múltiples clicks
    
    setHiding(true);
    setTimeout(() => {
      router.push('/store');
    }, 400);
  };

  return (
    <div 
      className={`splash-container${hiding ? ' splash-hidden' : ''}`} 
      aria-label="Cargando" 
      role="button" 
      onClick={handleDismiss}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          handleDismiss(e as any);
        }
      }}
      tabIndex={0}
      style={{ cursor: 'pointer' }}
    >
      <div className="splash-burst" aria-hidden="true" />
      <div className="splash-bounce">
        <img src="/images/logo.jpg" alt="Vicenzo" className="logo" />
      </div>
    </div>
  );
}


