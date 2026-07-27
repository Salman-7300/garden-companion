import Link from "next/link";

export default function SignInInfoPage() {
  return (
    <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24, background: "#f5efe2", color: "#283121", fontFamily: '"Trebuchet MS", Arial, sans-serif' }}>
      <section style={{ width: "min(560px, 100%)", padding: 32, border: "1px solid #e9dfce", borderRadius: 24, background: "#fffaf0", boxShadow: "0 18px 42px rgba(83, 69, 42, 0.08)" }}>
        <p style={{ margin: "0 0 10px", color: "#60784f", fontSize: 12, fontWeight: 700, letterSpacing: ".09em" }}>GARDEN COMPANION</p>
        <h1 style={{ margin: "0 0 14px", fontSize: 32, letterSpacing: "-.05em" }}>Lokale Netlify-Version</h1>
        <p style={{ margin: "0 0 22px", lineHeight: 1.6 }}>Diese selbst hochgeladene Version speichert Pflanzen, Aufgaben und Journal lokal auf deinem Gerät. Für ein Backup kannst du in den Einstellungen Export und Import verwenden.</p>
        <Link href="/" style={{ display: "inline-flex", padding: "12px 18px", borderRadius: 12, color: "#fffaf1", background: "#d9702f", textDecoration: "none", fontWeight: 700 }}>Zurück zur App</Link>
      </section>
    </main>
  );
}
