/**
 * DOM-wide script and iframe mutation blocking interferes with third-party
 * widgets and portal-based UI. Keep this compatibility export inert; security
 * boundaries belong in CSP/HTTP headers, not a client MutationObserver.
 */
export function installDomShield(): void {}
