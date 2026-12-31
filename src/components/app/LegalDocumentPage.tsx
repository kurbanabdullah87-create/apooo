import { Link } from "@tanstack/react-router";
import { LEGAL_DOCUMENTS, LEGAL_VERSION } from "@/lib/legal-documents";

export function LegalDocumentSections({ documentKey, language }: {
  documentKey: keyof typeof LEGAL_DOCUMENTS; language: "tr" | "en";
}) {
  const doc = LEGAL_DOCUMENTS[documentKey][language];
  return <section lang={language} className="space-y-5">
    {doc.sections.map(([title, paragraphs]) => <section key={title} className="space-y-2">
      <h3 className="text-lg font-semibold text-foreground">{title}</h3>
      {paragraphs.map((text) => <p key={text} className="leading-7 text-muted-foreground">{text}</p>)}
    </section>)}
  </section>;
}

export function LegalDocumentPage({ documentKey }: { documentKey: "terms" | "privacy" }) {
  const doc = LEGAL_DOCUMENTS[documentKey];
  return <main className="min-h-dvh bg-background px-4 py-8 text-foreground sm:px-6 sm:py-12">
    <article className="mx-auto max-w-3xl space-y-7">
      <nav className="flex flex-wrap gap-4 text-sm" aria-label="Yasal sayfalar">
        <Link to="/auth" className="text-primary underline">Giriş</Link>
        <Link to="/kullanim-sartlari" className="text-primary underline">Kullanıcı sözleşmesi</Link>
        <Link to="/gizlilik" className="text-primary underline">Gizlilik</Link>
        <Link to="/hesap-sil" className="text-primary underline">Hesap silme</Link>
        <Link to="/gizlilik" hash="cerezler" className="text-primary underline">Çerezler</Link>
      </nav>
      <header className="rounded-3xl border border-primary/25 bg-gradient-to-br from-primary/10 via-card to-card p-6 sm:p-9">
        <p className="text-sm font-semibold text-primary">Yevmiyelerim · Yasal bilgiler</p>
        <h1 className="mt-2 text-3xl font-bold sm:text-4xl">{doc.tr.title}</h1>
        <p className="mt-3 text-sm text-muted-foreground">Sürüm {LEGAL_VERSION}</p>
      </header>
      <LegalDocumentSections documentKey={documentKey} language="tr"/>
      {documentKey === "privacy" && <>
        <p><a href="mailto:abdullahkurban670@gmail.com" className="text-primary underline">Gizlilik başvurusu için e-posta gönder</a></p>
        {(["storage", "analytics", "gemini"] as const).map((key) => <section key={key} id={key === "storage" ? "cerezler" : key} className="scroll-mt-20 space-y-4 rounded-2xl border bg-card p-5">
          <h2 className="text-xl font-bold">{LEGAL_DOCUMENTS[key].tr.title}</h2>
          <LegalDocumentSections documentKey={key} language="tr"/>
        </section>)}
      </>}
      <details lang="en" className="rounded-2xl border bg-card p-5">
        <summary className="cursor-pointer font-semibold">{doc.en.title} · English</summary>
        <div className="mt-5 space-y-6">
          <LegalDocumentSections documentKey={documentKey} language="en"/>
          {documentKey === "privacy" && (["storage", "analytics", "gemini"] as const).map((key) => <section key={key} className="space-y-3">
            <h2 className="text-xl font-semibold">{LEGAL_DOCUMENTS[key].en.title}</h2>
            <LegalDocumentSections documentKey={key} language="en"/>
          </section>)}
        </div>
      </details>
    </article>
  </main>;
}
