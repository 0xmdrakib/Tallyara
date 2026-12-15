'use client';

import { ArrowUpRight, Menu, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

export function SiteHeader({signedIn}: {signedIn: boolean}) {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const header = useRef<HTMLElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const update = () => setScrolled(window.scrollY > 0);
    const wide = window.matchMedia('(min-width: 721px)');
    const reset = () => setOpen(false);
    update();
    window.addEventListener('scroll', update, {passive: true});
    wide.addEventListener('change', reset);
    return () => {
      window.removeEventListener('scroll', update);
      wide.removeEventListener('change', reset);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    function dismiss(event: Event) {
      if (event.target instanceof Node && !header.current?.contains(event.target)) setOpen(false);
    }
    function escape(event: KeyboardEvent) {
      if (event.key !== 'Escape') return;
      setOpen(false);
      toggle.current?.focus();
    }
    document.addEventListener('pointerdown', dismiss);
    document.addEventListener('focusin', dismiss);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', dismiss);
      document.removeEventListener('focusin', dismiss);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);

  return <header ref={header} className="site-bar" data-scrolled={scrolled}>
    <div className="site-head">
      <a className="wordmark" href="#top" onClick={()=>setOpen(false)}>
        <span className="brand-mark" aria-hidden="true"/>Tallyara
      </a>
      <button className="site-toggle" ref={toggle} type="button" aria-controls="site-nav"
        aria-expanded={open} aria-label={open ? 'Close menu' : 'Open menu'} onClick={()=>setOpen(!open)}>
        {open ? <X size={21}/> : <Menu size={21}/>}
      </button>
      <nav id="site-nav" aria-label="Product" data-open={open} onClick={()=>setOpen(false)}>
        <a href="#features">Features</a>
        <a href="#setup">How it works</a>
        <a href="#faq">FAQ</a>
        <a href={signedIn ? '/dashboard' : '/sign-in'} className="site-login">
          {signedIn ? 'Dashboard' : 'Sign in'} <ArrowUpRight size={16}/>
        </a>
      </nav>
    </div>
  </header>;
}
