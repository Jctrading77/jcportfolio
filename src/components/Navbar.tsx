"use client";
import { useEffect, useState } from "react";
import Container from "./Container";

const navItems = [
  { href: "#sobre", label: "Sobre" },
  { href: "#projetos", label: "Projetos" },
  { href: "#habilidades", label: "Habilidades" },
  { href: "#cripto", label: "Cripto" },
  { href: "#contato", label: "Contato" },
];

export default function Navbar() {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState<string>("");

  useEffect(() => {
    const onHashChange = () => setActive(window.location.hash);
    onHashChange();
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  return (
    <header className="sticky top-0 z-50 backdrop-blur supports-[backdrop-filter]:bg-white/80 bg-white/70 border-b border-neutral-200">
      <nav className="py-3">
        <Container className="flex items-center justify-between">
        <a href="#" className="font-semibold tracking-tight text-lg">
          JC Portfolio
        </a>
        <button
          className="sm:hidden inline-flex items-center rounded-md border border-neutral-300 px-3 py-2 text-sm hover:bg-neutral-100 text-neutral-900"
          aria-label="Abrir menu"
          onClick={() => setOpen((v) => !v)}
        >
          ☰
        </button>
        <ul className="hidden sm:flex items-center gap-6 text-sm">
          {navItems.map((item) => (
            <li key={item.href}>
              <a
                href={item.href}
                className={`hover:text-neutral-900 text-neutral-700 transition-colors ${active === item.href ? "text-neutral-900" : ""}`}
              >
                {item.label}
              </a>
            </li>
          ))}
        </ul>
        </Container>
      </nav>
      {open && (
        <ul className="sm:hidden px-4 pb-4 space-y-2">
          {navItems.map((item) => (
            <li key={item.href}>
              <a
                href={item.href}
                className="block rounded-md border border-neutral-200 px-3 py-2 text-sm hover:bg-neutral-100 text-neutral-900"
                onClick={() => setOpen(false)}
              >
                {item.label}
              </a>
            </li>
          ))}
        </ul>
      )}
    </header>
  );
}