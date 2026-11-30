const allowedScriptHosts = new Set(["challenges.cloudflare.com"]);
const allowedFrameHosts = new Set(["challenges.cloudflare.com", "accounts.google.com", "www.youtube.com", "www.youtube-nocookie.com"]);

export function installDomShield() {
  if (typeof window === "undefined" || window.top !== window.self) return;
  const validHost = (value: string, extra: Set<string>) => {
    try {
      const url = new URL(value, location.origin);
      return url.origin === location.origin || extra.has(url.hostname) || url.hostname.endsWith(".google.com");
    } catch { return false; }
  };
  const inspect = (node: Node) => {
    if (!(node instanceof Element)) return;
    const suspicious = [node, ...node.querySelectorAll("script,iframe")];
    for (const element of suspicious) {
      if (element instanceof HTMLScriptElement && (!element.src || !validHost(element.src, allowedScriptHosts))) element.remove();
      if (element instanceof HTMLIFrameElement && !validHost(element.src, allowedFrameHosts)) element.remove();
    }
  };
  new MutationObserver((records) => {
    for (const record of records) for (const node of record.addedNodes) inspect(node);
  }).observe(document.documentElement, { childList: true, subtree: true });
  for (const node of document.querySelectorAll("script[src],iframe")) inspect(node);
}
