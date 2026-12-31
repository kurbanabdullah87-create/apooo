import { chromium, webkit } from 'playwright';
import assert from 'node:assert/strict';

const base = new URL(process.argv[2]).origin;
const id = '00000000-0000-4000-a000-000000000001';
const user = { id, email: 'preview@example.invalid', aud: 'authenticated', role: 'authenticated', app_metadata: { provider: 'email' }, user_metadata: {}, created_at: new Date().toISOString() };
for (const type of [chromium, webkit]) {
  const browser = await type.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    await page.route('**/*', async (route) => {
      const url = new URL(route.request().url());
      if (url.origin === base && !url.pathname.startsWith('/__supabase/')) return route.continue();
      const table = url.pathname.split('/').pop();
      if (process.env.DEBUG_FINANCE) console.log('mock', table, url.search.slice(0, 140));
      let data = [];
      if (table === 'legal_consent_status') data = { terms: true, privacy: true, analytics: false, gemini: false };
      else if (table === 'user') data = user;
      else if (table === 'profiles') data = [{ id, team_id: id, role: 'owner', display_name: 'Örnek Usta' }];
      else if (table === 'business_profiles') data = [{ id, team_id: id, name: 'Örnek', currency: 'TRY', is_default: true, is_archived: false }];
      else if (table === 'work_records' && url.searchParams.get('kind') === 'eq.advance') data = [{ id: 'advance-1', owner_id: id, team_id: id, kind: 'advance', created_at: '2026-12-01T00:00:00Z', payload: { date: '2026-12-01', amount: 250, currency: 'EUR', notes: 'Test avans' } }];
      return route.fulfill({ json: data, headers: { 'access-control-allow-origin': base } });
    });
    await page.addInitScript(({ user }) => {
      localStorage.setItem('sb-diaefnkygcbpbzrtmank-auth-token', JSON.stringify({ access_token: 'preview-only', refresh_token: 'local-only', expires_at: Math.floor(Date.now() / 1000) + 3600, token_type: 'bearer', user }));
    }, { user });
    await page.goto(`${base}/banka`);
    await page.getByText('Uygulama finans kayıtları', { exact: true }).waitFor({ timeout: 20000 });
    await page.getByText('Avans', { exact: true }).waitFor({ timeout: 20000 });
    assert.match(await page.locator('details').filter({ hasText: 'Avans' }).first().innerText(), /250/);
    console.log(`${type.name()}: mocked financial activity visible`);
  } finally { await browser.close(); }
}
