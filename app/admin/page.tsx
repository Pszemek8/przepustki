"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import type { User } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";

type Pass = { id: string; code: string; message: string; reuse_message: string; one_time: boolean; active: boolean; used_at: string | null; created_at: string; folder_id: string | null };
type Folder = { id: string; name: string; created_at: string };

export default function AdminPage() {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [passes, setPasses] = useState<Pass[]>([]);
  const [folders, setFolders] = useState<Folder[]>([]);
  const [selectedFolderId, setSelectedFolderId] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [message, setMessage] = useState("");
  const [reuseMessage, setReuseMessage] = useState("");
  const [oneTime, setOneTime] = useState(true);
  const [editing, setEditing] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!supabase) { setReady(true); return; }
    supabase.auth.getSession().then(({ data }) => { setUser(data.session?.user ?? null); setReady(true); });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => setUser(session?.user ?? null));
    return () => listener.subscription.unsubscribe();
  }, []);
  useEffect(() => { if (user) { loadPasses(); loadFolders(); } }, [user]);

  async function loadPasses() {
    if (!supabase) return;
    const { data, error } = await supabase.from("passes").select("*").order("created_at", { ascending: false });
    if (error) setNotice("Nie można pobrać kodów. Sprawdź uprawnienia administratora.");
    else setPasses((data ?? []) as Pass[]);
  }
  async function loadFolders() {
    if (!supabase) return;
    const { data, error } = await supabase.from("pass_folders").select("*").order("name", { ascending: true });
    if (error) setNotice("Nie można pobrać folderów. Odśwież stronę i spróbuj ponownie.");
    else setFolders((data ?? []) as Folder[]);
  }
  async function refreshAll() { await Promise.all([loadPasses(), loadFolders()]); }

  async function login(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!supabase) return;
    setBusy(true); setNotice("");
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setBusy(false); if (error) setNotice("Logowanie nie powiodło się. Sprawdź dane konta administratora.");
  }
  async function savePass(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!supabase) return;
    if (!code.trim() || !message.trim() || (oneTime && !reuseMessage.trim())) { setNotice("Uzupełnij wymagane pola."); return; }
    setBusy(true); setNotice("");
    const payload = { code: code.trim().toUpperCase(), message: message.trim(), reuse_message: reuseMessage.trim(), one_time: oneTime, folder_id: selectedFolderId };
    const result = editing ? await supabase.from("passes").update(payload).eq("id", editing) : await supabase.from("passes").insert(payload);
    setBusy(false);
    if (result.error) { setNotice(result.error.message.includes("duplicate") ? "Taki kod już istnieje." : "Nie udało się zapisać. Spróbuj ponownie."); return; }
    resetEditor(); setNotice("Zapisano!"); await loadPasses();
  }
  function resetEditor() { setEditing(null); setCode(""); setMessage(""); setReuseMessage(""); setOneTime(true); }
  function editPass(pass: Pass) { setEditing(pass.id); setCode(pass.code); setMessage(pass.message); setReuseMessage(pass.reuse_message); setOneTime(pass.one_time); setSelectedFolderId(pass.folder_id); setNotice(""); }
  async function togglePass(pass: Pass) {
    if (!supabase) return;
    const { error } = await supabase.from("passes").update({ active: !pass.active }).eq("id", pass.id);
    if (error) setNotice("Nie udało się zmienić statusu."); else await loadPasses();
  }
  async function deletePass(id: string) {
    if (!supabase || !window.confirm("Na pewno usunąć ten kod?")) return;
    const { error } = await supabase.from("passes").delete().eq("id", id);
    if (error) setNotice("Nie udało się usunąć kodu."); else { setNotice("Kod usunięty."); await loadPasses(); }
  }
  async function createFolder() {
    if (!supabase) return;
    const name = window.prompt("Nazwa nowego folderu:");
    if (!name?.trim()) return;
    const { data, error } = await supabase.from("pass_folders").insert({ name: name.trim() }).select().single();
    if (error) { setNotice(error.code === "23505" ? "Folder o takiej nazwie już istnieje." : "Nie udało się utworzyć folderu."); return; }
    await loadFolders();
    setSelectedFolderId(data.id);
    setNotice("Folder utworzony.");
  }
  async function renameFolder(folder: Folder) {
    if (!supabase) return;
    const name = window.prompt("Nowa nazwa folderu:", folder.name);
    if (!name?.trim() || name.trim() === folder.name) return;
    const { error } = await supabase.from("pass_folders").update({ name: name.trim() }).eq("id", folder.id);
    if (error) { setNotice(error.code === "23505" ? "Folder o takiej nazwie już istnieje." : "Nie udało się zmienić nazwy folderu."); return; }
    setNotice("Nazwa folderu zmieniona."); await loadFolders();
  }
  async function deleteFolder(folder: Folder) {
    if (!supabase || !window.confirm(`Usunąć folder „${folder.name}”? Przepustki z tego folderu trafią do Ogólne.`)) return;
    const { error } = await supabase.from("pass_folders").delete().eq("id", folder.id);
    if (error) { setNotice("Nie udało się usunąć folderu."); return; }
    if (selectedFolderId === folder.id) setSelectedFolderId(null);
    if (editing) resetEditor();
    setNotice("Folder usunięty. Jego przepustki są teraz w Ogólne."); await refreshAll();
  }
  async function movePass(passId: string, folderId: string) {
    if (!supabase) return;
    const { error } = await supabase.from("passes").update({ folder_id: folderId || null }).eq("id", passId);
    if (error) setNotice("Nie udało się przenieść przepustki."); else { setNotice("Przeniesiono przepustkę."); await loadPasses(); }
  }
  async function logout() { if (supabase) await supabase.auth.signOut(); setPasses([]); setFolders([]); }

  const visiblePasses = useMemo(() => passes.filter((pass) => pass.folder_id === selectedFolderId), [passes, selectedFolderId]);
  const selectedFolderName = selectedFolderId ? folders.find((folder) => folder.id === selectedFolderId)?.name ?? "Folder" : "Ogólne";

  if (!ready) return <main className="admin-shell"><p className="loading">Ładowanie panelu…</p></main>;
  if (!supabase) return <main className="admin-shell"><div className="login-card"><h1>Brak konfiguracji</h1><p>Dodaj zmienne Supabase w ustawieniach Vercel.</p><Link href="/">← Wróć</Link></div></main>;
  if (!user) return (
    <main className="admin-shell">
      <Link href="/" className="back-link">← Strona główna</Link>
      <form className="login-card" onSubmit={login}>
        <div className="brand-mark large-mark">P</div><div className="eyebrow">STREFA ADMINISTRATORA</div>
        <h1>Witaj z powrotem.</h1><p>Zaloguj się na konto administratora.</p>
        <label htmlFor="email">E-MAIL</label><input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required placeholder="admin@example.com" />
        <label htmlFor="password">HASŁO</label><input id="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required placeholder="••••••••" />
        <button className="primary-button" disabled={busy}>{busy ? "Logowanie…" : "Zaloguj się"} <span>↗</span></button>
        {notice && <p className="notice">{notice}</p>}
      </form>
    </main>
  );

  return (
    <main className="admin-shell dashboard">
      <header className="admin-header"><Link className="brand" href="/"><span className="brand-mark">P</span> przepustki</Link><div className="admin-user">{user.email}<button className="text-button" onClick={logout}>Wyloguj</button></div></header>
      <div className="dashboard-heading"><div><div className="eyebrow">CENTRUM DOWODZENIA</div><h1>Panel admina<span>.</span></h1><p>Ustaw własne komunikaty dla każdego kodu.</p></div><div className="count-card"><strong>{passes.length}</strong><span>WSZYSTKIE KODY</span></div></div>
      <div className="folder-toolbar">
        <div className="folder-tabs" aria-label="Foldery przepustek">
          <button className={selectedFolderId === null ? "folder-tab selected" : "folder-tab"} onClick={() => { setSelectedFolderId(null); resetEditor(); }}>▦ Ogólne <span>{passes.filter((pass) => !pass.folder_id).length}</span></button>
          {folders.map((folder) => <div className="folder-tab-wrap" key={folder.id}>
            <button className={selectedFolderId === folder.id ? "folder-tab selected" : "folder-tab"} onClick={() => { setSelectedFolderId(folder.id); resetEditor(); }}>▰ {folder.name} <span>{passes.filter((pass) => pass.folder_id === folder.id).length}</span></button>
            <button className="folder-action" title={`Zmień nazwę folderu ${folder.name}`} onClick={() => renameFolder(folder)}>✎</button>
            <button className="folder-action folder-delete" title={`Usuń folder ${folder.name}`} onClick={() => deleteFolder(folder)}>×</button>
          </div>)}
        </div>
        <button className="add-folder-button" onClick={createFolder}>＋ Dodaj folder</button>
      </div>
      <div className="admin-grid">
        <form className="editor-card" onSubmit={savePass}>
          <div className="card-kicker">{editing ? "EDYCJA PRZEPUSTKI" : "NOWA PRZEPUSTKA"}</div><h2>{editing ? "Zmień dane kodu" : "Utwórz nowy kod"}</h2>
          <label htmlFor="pass-code">KOD</label><input id="pass-code" value={code} onChange={(e) => setCode(e.target.value)} placeholder="NP. KOT-2026" maxLength={80} required />
          <label htmlFor="pass-folder">FOLDER</label><select id="pass-folder" value={selectedFolderId ?? ""} onChange={(e) => setSelectedFolderId(e.target.value || null)}><option value="">Ogólne</option>{folders.map((folder) => <option key={folder.id} value={folder.id}>{folder.name}</option>)}</select>
          <label className="one-time-option"><input type="checkbox" checked={oneTime} onChange={(e) => setOneTime(e.target.checked)} /> Kod jednorazowy</label>
          <label htmlFor="pass-message">{oneTime ? "KOMUNIKAT PRZY PIERWSZYM UŻYCIU" : "KOMUNIKAT (ZA KAŻDYM RAZEM)"}</label><textarea id="pass-message" value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Co ma się wyświetlić za pierwszym razem?" rows={4} required />
          {oneTime && <><label htmlFor="pass-reuse-message">KOMUNIKAT PO PONOWNYM UŻYCIU</label><textarea id="pass-reuse-message" value={reuseMessage} onChange={(e) => setReuseMessage(e.target.value)} placeholder="Co ma się wyświetlić, gdy ktoś wpisze ten kod ponownie?" rows={4} required /></>}
          <button className="primary-button" disabled={busy}>{busy ? "Zapisuję…" : editing ? "Zapisz zmiany" : "Dodaj kod"} <span>↗</span></button>
          {editing && <button className="text-button cancel-button" type="button" onClick={resetEditor}>Anuluj edycję</button>}
          {notice && <p className="notice">{notice}</p>}
        </form>
        <section className="list-card"><div className="list-top"><div><div className="card-kicker">BAZA PRZEPUSTEK</div><h2>{selectedFolderName}</h2></div><button className="refresh-button" onClick={refreshAll}>↻</button></div>
          {visiblePasses.length === 0 ? <div className="empty-state"><span>✦</span><p>Ten folder jest pusty.</p><small>Dodaj przepustkę lub przenieś ją tutaj z innego folderu.</small></div> :
            <div className="pass-list">{visiblePasses.map((pass) => <article className="pass-item" key={pass.id}><div className="pass-info"><div className="pass-code">{pass.code}<span className={pass.active ? "status active" : "status inactive"}>{pass.active ? "AKTYWNY" : "WYŁĄCZONY"}</span><span className="status">{pass.one_time ? "JEDNORAZOWY" : "WIELOKROTNY"}</span>{pass.one_time && pass.used_at && <span className="status inactive">JUŻ UŻYTY</span>}</div><p><strong>Pierwszy raz:</strong> {pass.message}</p><p><strong>Kolejny raz:</strong> {pass.reuse_message}</p></div><div className="pass-actions"><label className="move-pass-label">Przenieś do <select aria-label={`Folder przepustki ${pass.code}`} value={pass.folder_id ?? ""} onChange={(e) => movePass(pass.id, e.target.value)}><option value="">Ogólne</option>{folders.map((folder) => <option key={folder.id} value={folder.id}>{folder.name}</option>)}</select></label><button onClick={() => editPass(pass)}>Edytuj</button><button onClick={() => togglePass(pass)}>{pass.active ? "Wyłącz" : "Włącz"}</button><button className="danger" onClick={() => deletePass(pass.id)}>Usuń</button></div></article>)}</div>}
        </section>
      </div>
      <p className="admin-footnote">Zmiany zapisują się bezpośrednio w bazie Supabase.</p>
    </main>
  );
}
