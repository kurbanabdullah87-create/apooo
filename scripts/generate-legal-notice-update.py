from pathlib import Path
import hashlib
import json
import re
import sys

source = Path("src/lib/legal-documents.ts").read_text(encoding="utf-8")
version = source.split('LEGAL_VERSION = "')[1].split('"')[0]
documents = json.loads(source.split("LEGAL_DOCUMENTS = ", 1)[1].rsplit(" as const;", 1)[0])
original = Path("supabase/migrations/20261229133246_legal_consent_audit.sql").read_text(encoding="utf-8")
sql = "-- Publish expanded notices without modifying historical evidence.\n"
for key, document in documents.items():
    content = json.dumps(document, ensure_ascii=False, sort_keys=True, separators=(",", ":"))
    digest = hashlib.sha256(content.encode()).hexdigest()
    sql += f"insert into public.legal_document_versions(document_key,version,content_json,sha256_hex) values ('{key}','{version}',$legal_doc${content}$legal_doc$,'{digest}');\n"
for name in ("legal_consent_status", "record_legal_acceptance", "set_legal_preference"):
    match = re.search(r"create function public\." + name + r"\([\s\S]*?\n\$\$;", original)
    if not match:
        raise SystemExit(f"Missing function: {name}")
    sql += "\n" + match.group().replace("create function", "create or replace function", 1).replace("'2026-12-29'", f"'{version}'") + "\n"
target = Path(sys.argv[1])
if target.exists() and target.stat().st_size:
    raise SystemExit("Refusing to overwrite an existing migration")
target.write_text(sql, encoding="utf-8")
