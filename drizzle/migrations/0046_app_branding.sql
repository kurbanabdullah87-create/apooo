CREATE TABLE IF NOT EXISTS public.app_branding (
  id integer PRIMARY KEY CHECK (id = 1),
  logo_url text,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL
);

INSERT INTO public.app_branding (id, logo_url) VALUES (1, NULL) ON CONFLICT (id) DO NOTHING;
ALTER TABLE public.app_branding ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.app_branding TO anon, authenticated;
GRANT INSERT, UPDATE ON public.app_branding TO authenticated;
DROP POLICY IF EXISTS "Public can read app branding" ON public.app_branding;
CREATE POLICY "Public can read app branding" ON public.app_branding FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "Admins can update app branding" ON public.app_branding;
CREATE POLICY "Admins can update app branding" ON public.app_branding FOR ALL TO authenticated
  USING (public.is_app_admin()) WITH CHECK (public.is_app_admin());

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('app-branding', 'app-branding', true, 2097152, ARRAY['image/png','image/jpeg','image/webp'])
ON CONFLICT (id) DO UPDATE SET public = true, file_size_limit = 2097152, allowed_mime_types = ARRAY['image/png','image/jpeg','image/webp'];
DROP POLICY IF EXISTS "Public can read app branding images" ON storage.objects;
CREATE POLICY "Public can read app branding images" ON storage.objects FOR SELECT TO anon, authenticated USING (bucket_id = 'app-branding');
DROP POLICY IF EXISTS "Admins can upload app branding images" ON storage.objects;
CREATE POLICY "Admins can upload app branding images" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'app-branding' AND public.is_app_admin());
DROP POLICY IF EXISTS "Admins can update app branding images" ON storage.objects;
CREATE POLICY "Admins can update app branding images" ON storage.objects FOR UPDATE TO authenticated USING (bucket_id = 'app-branding' AND public.is_app_admin()) WITH CHECK (bucket_id = 'app-branding' AND public.is_app_admin());
