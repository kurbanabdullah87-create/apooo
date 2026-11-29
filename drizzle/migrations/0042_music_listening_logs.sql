CREATE TABLE IF NOT EXISTS public.music_listening_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  video_id text NOT NULL DEFAULT '',
  title text NOT NULL CHECK (length(title) <= 500),
  artist_channel text NOT NULL DEFAULT '' CHECK (length(artist_channel) <= 300),
  thumbnail_url text NOT NULL DEFAULT '' CHECK (length(thumbnail_url) <= 2048),
  seconds_listened integer NOT NULL CHECK (seconds_listened BETWEEN 1 AND 86400),
  source text NOT NULL DEFAULT 'player' CHECK (source IN ('player','takeout')),
  played_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS music_listening_logs_user_played_idx
  ON public.music_listening_logs(user_id, played_at DESC);
ALTER TABLE public.music_listening_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.music_listening_logs FORCE ROW LEVEL SECURITY;
REVOKE ALL ON public.music_listening_logs FROM PUBLIC, anon;
GRANT SELECT, INSERT, DELETE ON public.music_listening_logs TO authenticated;
GRANT ALL ON public.music_listening_logs TO service_role;
DROP POLICY IF EXISTS "users manage own music listening logs" ON public.music_listening_logs;
CREATE POLICY "users manage own music listening logs" ON public.music_listening_logs
  FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.record_music_listening(
  _video_id text, _title text, _artist_channel text, _thumbnail_url text,
  _seconds_listened integer, _source text DEFAULT 'player', _played_at timestamptz DEFAULT now()
) RETURNS uuid
LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE result_id uuid;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Oturum gerekli.'; END IF;
  IF coalesce(length(_title), 0) NOT BETWEEN 1 AND 500
    OR coalesce(_seconds_listened, 0) NOT BETWEEN 1 AND 86400
    OR coalesce(_source, '') NOT IN ('player','takeout') THEN
    RAISE EXCEPTION 'Dinleme kaydı geçersiz.';
  END IF;
  INSERT INTO public.music_listening_logs(user_id,video_id,title,artist_channel,thumbnail_url,seconds_listened,source,played_at)
    VALUES (auth.uid(),left(coalesce(_video_id,''),128),_title,left(coalesce(_artist_channel,''),300),left(coalesce(_thumbnail_url,''),2048),_seconds_listened,_source,coalesce(_played_at,now()))
    RETURNING id INTO result_id;
  RETURN result_id;
END;
$$;
REVOKE ALL ON FUNCTION public.record_music_listening(text,text,text,text,integer,text,timestamptz) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_music_listening(text,text,text,text,integer,text,timestamptz) TO authenticated;
