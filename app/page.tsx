"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";

export default function Home() {
  const [code, setCode] = useState("");
  const [message, setMessage] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");

  async function checkCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) {
      setStatus("error");
      setMessage("Strona nie jest jeszcze połączona z bazą danych.");
      return;
    }
    if (!code.trim()) {
      setStatus("error");
      setMessage("Najpierw wpisz kod.");
      return;
    }
    setStatus("loading");
    setMessage("");
    const { data, error } = await supabase.rpc("get_pass_message", { input_code: code.trim() });
    if (error) {
      setStatus("error");
      setMessage("Nie udało się sprawdzić kodu. Spróbuj ponownie później.");
      return;
    }
    const result = Array.isArray(data) ? data[0] : data;
    if (!result?.message) {
      setStatus("error");
      setMessage("Ten kod jest nieprawidłowy lub nieaktywny.");
      return;
    }
    setStatus("success");
    setMessage(result.message);
  }

  function closeMessage() {
    setStatus("idle");
    setMessage("");
  }

  return (
    <main className="page-shell">
      <div className="glow glow-one" />
      <div className="glow glow-two" />
      <header className="topbar">
        <Link className="brand" href="/"><span className="brand-mark">P</span> przepustki</Link>
        <span className="top-note"><span className="live-dot" /> SYSTEM ONLINE</span>
      </header>
      <section className="hero">
        <div className="eyebrow"><span>✦</span> TWOJA WIADOMOŚĆ CZEKA</div>
        <h1>Masz kod?<br /><span>Odkryj, co oznacza.</span></h1>
        <p className="subtitle">Wpisz swój unikalny kod, aby wyświetlić przypisaną do niego wiadomość.</p>
        <form className="code-card" onSubmit={checkCode}>
          <label htmlFor="code">TWÓJ KOD</label>
          <div className="input-wrap">
            <span className="input-icon">⌁</span>
            <input id="code" value={code} onChange={(e) => setCode(e.target.value)} placeholder="Np. KOT-2026" autoComplete="off" />
          </div>
          <button className="primary-button" disabled={status === "loading"} type="submit">
            {status === "loading" ? "Sprawdzam..." : "Sprawdź kod"} <span>↗</span>
          </button>
          {status === "error" && message && <div className="result result-error" role="alert">
            <span className="result-symbol">!</span>
            <p>{message}</p>
          </div>}
          <div className="secure-note"><span>▣</span> Każdy kod prowadzi do osobnej wiadomości</div>
        </form>
        <div className="bottom-hint">NIE MASZ KODU? POPROŚ O NIEGO ADMINISTRATORA.</div>
      </section>
      <footer className="footer"><span>PRZEPUSTKI © 2026</span><Link href="/admin">Panel administratora ↗</Link></footer>

      {status === "success" && (
        <div className="message-screen" role="dialog" aria-modal="true" aria-labelledby="message-title">
          <div className="message-screen-glow" />
          <div className="fullscreen-message">
            <div className="message-star">✦</div>
            <div className="message-label">WIADOMOŚĆ DLA CIEBIE</div>
            <h2 id="message-title">Udało się!</h2>
            <p className="message-content">{message}</p>
            <button className="primary-button message-close" type="button" onClick={closeMessage}>Zamknij wiadomość <span>×</span></button>
          </div>
        </div>
      )}
    </main>
  );
}