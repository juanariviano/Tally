"use client";

import { ArrowDownRightIcon } from "lucide-react";
import { useRef, useState, type MouseEvent, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { SignInLink } from "./header-cta";

const sections = [
  { href: "#cara-kerja", label: "Cara kerja" },
  { href: "#coba", label: "Kalkulator" },
  { href: "#fitur", label: "Tanya jawab" },
];

export function LandingHeader({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);

  function followSection(event: MouseEvent<HTMLAnchorElement>) {
    if (!open || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    // Tutup panel sebelum browser menghitung posisi tujuan tautan.
    flushSync(() => setOpen(false));
  }

  return (
    <header
      className="nav landing-header"
      onKeyDown={(event) => {
        if (event.key !== "Escape" || !open) return;
        event.preventDefault();
        setOpen(false);
        toggle.current?.focus();
      }}
    >
      <div className="wrap landing-nav">
        {children}
        <button
          ref={toggle}
          type="button"
          className="landing-menu-toggle"
          aria-label={open ? "Tutup menu" : "Buka menu"}
          aria-expanded={open}
          aria-controls="landing-menu"
          onClick={() => setOpen((current) => !current)}
        >
          <span className="landing-menu-icon" aria-hidden>
            <span />
            <span />
            <span />
          </span>
        </button>
        <div id="landing-menu" className="landing-menu">
          <nav aria-label="Navigasi halaman" className="landing-links">
            {sections.map(({ href, label }) => (
              <a key={href} href={href} onClick={followSection}>
                {label}
                <ArrowDownRightIcon size={17} aria-hidden />
              </a>
            ))}
          </nav>
          <div className="landing-sign-in">
            <SignInLink onNavigate={() => setOpen(false)} />
          </div>
        </div>
      </div>
    </header>
  );
}
