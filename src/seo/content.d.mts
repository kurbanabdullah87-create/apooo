export interface SeoPage { slug: string; title: string; heading: string; description: string; intro: string }
export const origin: string;
export const home: SeoPage;
export const features: SeoPage[];
export function featurePath(slug: string): string;
export function renderLanding(feature?: SeoPage | null): string;
