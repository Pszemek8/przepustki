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
      </header>
      <section className="hero">
        <form className="code-card" onSubmit={checkCode}>
          <label htmlFor="code">TWÓJ KOD</label>
          <div className="input-wrap">
            <span className="input-icon">⌁</span>
            <input id="code" value={code} onChange={(e) => setCode(e.target.value)} placeholder="Wpisz kod" autoComplete="off" />
          </div>
          <button className="primary-button" disabled={status === "loading"} type="submit">
            {status === "loading" ? "Sprawdzam..." : "Sprawdź kod"} <span>↗</span>
          </button>
          {status === "error" && message && <div className="result result-error" role="alert">
            <span className="result-symbol">!</span>
            <p>{message}</p>
          </div>}
        </form>
      </section>

      {status === "success" && (
        <div className="message-screen" role="dialog" aria-modal="true" aria-label="Wiadomość">
          <div className="message-screen-glow" />
          <div className="fullscreen-message">
            <p className="message-content">{message}</p>
            <button className="primary-button message-close" type="button" onClick={closeMessage}>Zamknij wiadomość <span>×</span></button>
          </div>
        </div>
      )}
    </main>
  );
}
