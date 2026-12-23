export type EmptyKind = "box"|"calendar"|"wallet"|"document"|"team"|"map";
const drawings:Record<EmptyKind,React.ReactNode> = {
  box:<><path d="m12 25 20-10 20 10-20 10z"/><path d="M12 25v17l20 10 20-10V25M32 35v17M22 20l20 10"/></>,
  calendar:<><rect x="12" y="16" width="40" height="36" rx="5"/><path d="M12 27h40M22 12v9m20-9v9M22 35h6m8 0h6m-20 8h6"/></>,
  wallet:<><path d="M15 22h33a5 5 0 0 1 5 5v17a5 5 0 0 1-5 5H16a5 5 0 0 1-5-5V22a5 5 0 0 1 5-5h28"/><path d="M53 31H39a5 5 0 0 0 0 10h14m-13-5h1"/></>,
  document:<><path d="M19 11h18l10 11v30H19zM37 11v12h10M25 32h16m-16 8h12"/></>,
  team:<><circle cx="25" cy="24" r="8"/><path d="M11 48c0-9 6-14 14-14s14 5 14 14M39 17a7 7 0 0 1 0 14m3 5c6 1 11 6 11 12"/></>,
  map:<><path d="m11 19 14-6 14 6 14-6v33l-14 6-14-6-14 6zM25 13v33m14-27v33"/></>,
};
export function EmptyIllustration({kind="box"}:{kind?:EmptyKind}) {
  return <svg className="feature-empty-art size-16" viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{drawings[kind]}</svg>;
}
