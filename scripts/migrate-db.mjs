import postgres from "postgres";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const databaseUrl = process.env.LOVABLE_DB_MIGRATION_URL || process.env.POSTGRES_URL_NON_POOLING;

if (!databaseUrl) {
  console.warn("[db:migrate] No direct database URL configured; skipping migrations. Set POSTGRES_URL_NON_POOLING or LOVABLE_DB_MIGRATION_URL in Vercel to enable them.");
  process.exit(0);
}

const appSupabaseUrl = process.env.VITE_SUPABASE_URL;
if (!appSupabaseUrl) throw new Error("[db:migrate] VITE_SUPABASE_URL is required to verify the migration target.");
const expectedProjectRef = new URL(appSupabaseUrl).hostname.split(".")[0];
const dbUrl = new URL(databaseUrl);
const directDbProjectRef = dbUrl.hostname.match(/^db\.([a-z0-9]+)\.supabase\.co$/i)?.[1];
const poolerDbProjectRef = decodeURIComponent(dbUrl.username).match(/^postgres\.([a-z0-9]+)$/i)?.[1];
const databaseProjectRef = directDbProjectRef ?? poolerDbProjectRef;
if (!databaseProjectRef || databaseProjectRef !== expectedProjectRef) {
  throw new Error(`[db:migrate] Database target does not match VITE_SUPABASE_URL project ${expectedProjectRef}; refusing migrations.`);
}

const client = postgres(databaseUrl, {
  max: 1,
  connect_timeout: 10,
  idle_timeout: 5,
  onnotice: () => {},
});

async function tableExists(tx, name) {
  const [{ exists }] = await tx`SELECT to_regclass(${`public.${name}`}) IS NOT NULL AS exists`;
  return exists;
}

async function applyMigration(tx, file, label) {
  const sqlPath = file.startsWith("supabase/") ? resolve(root, file) : resolve(root, "drizzle/migrations", file);
  const sql = (await readFile(sqlPath, "utf8"))
    .replace(/^\s*BEGIN;\s*$/gim, "")
    .replace(/^\s*COMMIT;\s*$/gim, "");
  await tx.unsafe(sql).simple();
  console.log(`[db:migrate] Applied ${label}.`);
}

try {
  await client.begin(async (tx) => {
    const [{ paymentOrdersReady }] = await tx`
      SELECT to_regclass('public.payment_orders') IS NOT NULL
        AND to_regprocedure('public.complete_iyzico_plan_order(uuid,text,numeric,text)') IS NOT NULL
        AND EXISTS (
          SELECT 1 FROM pg_policies
          WHERE schemaname='public' AND tablename='payment_orders'
            AND policyname='users read own payment orders' AND cmd='SELECT'
        ) AS "paymentOrdersReady"
    `;
    if (!paymentOrdersReady && await tableExists(tx, "payment_orders")) {
      await applyMigration(tx, "0029_iyzico_checkout.sql", "0029_iyzico_checkout");
    } else if (paymentOrdersReady) {
      console.log("[db:migrate] iyzico checkout orders and access controls are ready.");
    }

    const debtTables = await Promise.all([
      tableExists(tx, "debt_records"),
      tableExists(tx, "debt_installments"),
      tableExists(tx, "debt_payments"),
    ]);

    if (debtTables.every(Boolean)) {
      console.log("[db:migrate] Debt and receivable tables already exist.");
    } else if (debtTables.some(Boolean)) {
      throw new Error("Debt migration is partially present; refusing to modify production data automatically.");
    } else {
      await applyMigration(tx, "0013_debts_and_installments.sql", "0013_debts_and_installments");
    }

    if (await tableExists(tx, "credit_card_records")) {
      console.log("[db:migrate] Credit-card installment table already exists.");
    } else {
      await applyMigration(tx, "0014_credit_card_installments.sql", "0014_credit_card_installments");
    }

    const [{ definition: workKindDefinition }] = await tx`
      SELECT pg_get_constraintdef(oid) AS definition
      FROM pg_constraint
      WHERE conrelid='public.work_records'::regclass AND conname='work_records_kind_check'
    `;
    const ratePolicies = await tx`
      SELECT policyname FROM pg_policies
      WHERE schemaname='public' AND tablename='work_records'
        AND policyname IN ('own exchange-rate snapshot read','own exchange-rate snapshot insert')
    `;
    if (!String(workKindDefinition ?? "").includes("exchange_rate") || ratePolicies.length !== 2) {
      await applyMigration(tx, "0015_exchange_rate_snapshots.sql", "0015_exchange_rate_snapshots");
    } else {
      console.log("[db:migrate] Exchange-rate snapshots are already secured.");
    }

    if (!(await tableExists(tx, "business_profiles"))) {
      await applyMigration(tx, "0016_business_profiles.sql", "0016_business_profiles");
    } else {
      const profileColumns = await tx`
        SELECT table_name, column_name FROM information_schema.columns
        WHERE table_schema='public' AND (
          (table_name='business_profiles' AND column_name IN ('id','team_id','name','is_default','is_archived','created_by')) OR
          (table_name IN ('work_records','transactions','expenses') AND column_name='profile_id')
        )
      `;
      const expectedProfileColumns = [
        'business_profiles:id','business_profiles:team_id','business_profiles:name',
        'business_profiles:is_default','business_profiles:is_archived','business_profiles:created_by',
        'work_records:profile_id','transactions:profile_id','expenses:profile_id',
      ];
      const found = new Set(profileColumns.map((row) => `${row.table_name}:${row.column_name}`));
      const absent = expectedProfileColumns.filter((column) => !found.has(column));
      if (absent.length) throw new Error(`Business profile migration is partially present; missing ${absent.join(', ')}. Refusing an automatic production repair.`);
      const policies = await tx`SELECT policyname FROM pg_policies WHERE schemaname='public' AND tablename='business_profiles'`;
      const triggers = await tx`SELECT tgname FROM pg_trigger WHERE tgrelid IN ('public.work_records'::regclass,'public.transactions'::regclass,'public.expenses'::regclass) AND NOT tgisinternal AND tgname LIKE 'assign_profile_%'`;
      const profileTriggers = await tx`SELECT tgname FROM pg_trigger WHERE tgrelid='public.business_profiles'::regclass AND NOT tgisinternal AND tgname IN ('audit_business_profile','protect_default_business_profile','touch_business_profile_updated_at')`;
      if (policies.length < 3 || triggers.length !== 3 || profileTriggers.length !== 3 || !(await tableExists(tx, 'business_profile_audit'))) throw new Error('Business profile schema is present but its access policies, audit table or validation triggers are incomplete. Refusing to continue.');
      console.log('[db:migrate] Business profile schema and ownership safeguards already exist.');
    }

    const [{ unassignedProfiles }] = await tx`
      SELECT
        (SELECT count(*) FROM public.work_records WHERE kind <> 'settings' AND profile_id IS NULL) +
        (SELECT count(*) FROM public.transactions WHERE profile_id IS NULL) +
        (SELECT count(*) FROM public.expenses WHERE profile_id IS NULL) AS "unassignedProfiles"
    `;
    if (Number(unassignedProfiles) > 0) {
      await applyMigration(tx, "0017_backfill_business_profile_defaults.sql", "0017_backfill_business_profile_defaults");
    }

    const [{ profileLifecycleReady }] = await tx`
      SELECT to_regprocedure('public.set_default_business_profile(uuid)') IS NOT NULL
        AND to_regprocedure('public.archive_business_profile(uuid)') IS NOT NULL AS "profileLifecycleReady"
    `;
    if (!profileLifecycleReady) {
      await applyMigration(tx, "0018_manage_default_business_profiles.sql", "0018_manage_default_business_profiles");
    }

    const [{ promiseTableExists }] = await tx`
      SELECT to_regclass('public.debt_payment_promises') IS NOT NULL AS "promiseTableExists"
    `;
    let appliedDebtPromiseMigration = false;
    if (!promiseTableExists) {
      await applyMigration(tx, "0019_debt_payment_promises.sql", "0019_debt_payment_promises");
      appliedDebtPromiseMigration = true;
    }

    let [{ debtPromiseReady }] = await tx`
      SELECT
        to_regprocedure('public.create_debt_payment_promise(uuid,uuid,numeric,date,text)') IS NOT NULL
        AND to_regprocedure('public.cancel_debt_payment_promise(uuid)') IS NOT NULL
        AND EXISTS (
          SELECT 1 FROM pg_class
          WHERE oid=to_regclass('public.debt_payment_promises')
            AND relrowsecurity AND relforcerowsecurity
        )
        AND EXISTS (
          SELECT 1 FROM pg_policies
          WHERE schemaname='public' AND tablename='debt_payment_promises'
            AND policyname='usta reads own payment promises' AND cmd='SELECT'
        )
        AND NOT EXISTS (
          SELECT 1 FROM pg_policies
          WHERE schemaname='public' AND tablename='debt_payment_promises'
            AND cmd IN ('INSERT','UPDATE','DELETE','ALL')
        )
        AND has_table_privilege('authenticated', 'public.debt_payment_promises', 'SELECT')
        AND NOT has_table_privilege('authenticated', 'public.debt_payment_promises', 'INSERT')
        AND NOT has_table_privilege('authenticated', 'public.debt_payment_promises', 'UPDATE')
        AND NOT has_table_privilege('authenticated', 'public.debt_payment_promises', 'DELETE')
        AND EXISTS (
          SELECT 1 FROM pg_proc
          WHERE oid=to_regprocedure('public.create_debt_payment_promise(uuid,uuid,numeric,date,text)') AND prosecdef
        )
        AND EXISTS (
          SELECT 1 FROM pg_proc
          WHERE oid=to_regprocedure('public.cancel_debt_payment_promise(uuid)') AND prosecdef
        )
        AND EXISTS (
          SELECT 1 FROM pg_trigger
          WHERE tgrelid='public.debt_payments'::regclass
            AND tgname='track_debt_payment_promise_after_insert'
            AND NOT tgisinternal
        ) AS "debtPromiseReady"
    `;
    if (!debtPromiseReady) {
      if (appliedDebtPromiseMigration) throw new Error("Debt payment-promise migration verification failed after apply.");
      await applyMigration(tx, "0028_repair_debt_payment_promises.sql", "0028_repair_debt_payment_promises");
      [{ debtPromiseReady }] = await tx`
        SELECT
          to_regprocedure('public.create_debt_payment_promise(uuid,uuid,numeric,date,text)') IS NOT NULL
          AND to_regprocedure('public.cancel_debt_payment_promise(uuid)') IS NOT NULL
          AND EXISTS (SELECT 1 FROM pg_class WHERE oid=to_regclass('public.debt_payment_promises') AND relrowsecurity AND relforcerowsecurity)
          AND (SELECT count(*)=1 FROM pg_policies WHERE schemaname='public' AND tablename='debt_payment_promises' AND policyname='usta reads own payment promises' AND cmd='SELECT')
          AND NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='debt_payment_promises' AND cmd IN ('INSERT','UPDATE','DELETE','ALL'))
          AND has_table_privilege('authenticated','public.debt_payment_promises','SELECT')
          AND NOT has_table_privilege('authenticated','public.debt_payment_promises','INSERT')
          AND NOT has_table_privilege('authenticated','public.debt_payment_promises','UPDATE')
          AND NOT has_table_privilege('authenticated','public.debt_payment_promises','DELETE')
          AND EXISTS (SELECT 1 FROM pg_proc WHERE oid=to_regprocedure('public.create_debt_payment_promise(uuid,uuid,numeric,date,text)') AND prosecdef)
          AND EXISTS (SELECT 1 FROM pg_proc WHERE oid=to_regprocedure('public.cancel_debt_payment_promise(uuid)') AND prosecdef)
          AND EXISTS (SELECT 1 FROM pg_trigger WHERE tgrelid='public.debt_payments'::regclass AND tgname='track_debt_payment_promise_after_insert' AND NOT tgisinternal)
          AS "debtPromiseReady"
      `;
      if (!debtPromiseReady) throw new Error("Debt payment-promise safeguards remain incomplete after the data-preserving repair.");
    } else {
      console.log("[db:migrate] Debt payment promises are already secured.");
    }

    const [{ receiptColumnExists, receiptIndexExists, receiptFunctionExists }] = await tx`
      SELECT
        EXISTS (
          SELECT 1 FROM pg_attribute
          WHERE attrelid='public.debt_payments'::regclass
            AND attname='receipt_no' AND NOT attisdropped
        ) AS "receiptColumnExists",
        to_regclass('public.debt_payments_owner_receipt_no_unique_idx') IS NOT NULL AS "receiptIndexExists",
        to_regprocedure('public.record_debt_payment_with_receipt(uuid,uuid,numeric,date,text,text)') IS NOT NULL AS "receiptFunctionExists"
    `;
    if (receiptColumnExists && receiptIndexExists && receiptFunctionExists) {
      console.log("[db:migrate] Debt payment receipt references are already secured.");
    } else {
      if (receiptColumnExists || receiptIndexExists || receiptFunctionExists) {
        throw new Error("Debt payment receipt migration is partially present; refusing an automatic production repair.");
      }
      await applyMigration(tx, "0020_debt_payment_receipts.sql", "0020_debt_payment_receipts");
    }

    const [{ rateSnapshotFunctionExists }] = await tx`
      SELECT EXISTS (
        SELECT 1 FROM pg_proc
        WHERE oid=to_regprocedure('public.save_exchange_rate_snapshot(uuid,numeric,numeric,numeric,text)')
          AND prosecdef
          AND proconfig @> ARRAY['search_path=""']::text[]
      ) AND coalesce(has_function_privilege('authenticated', to_regprocedure('public.save_exchange_rate_snapshot(uuid,numeric,numeric,numeric,text)'), 'EXECUTE'), false)
        AND NOT coalesce(has_function_privilege('anon', to_regprocedure('public.save_exchange_rate_snapshot(uuid,numeric,numeric,numeric,text)'), 'EXECUTE'), true)
        AS "rateSnapshotFunctionExists"
    `;
    let appliedRateSnapshotMigration = false;
    if (!rateSnapshotFunctionExists) {
      await applyMigration(tx, "0021_secure_exchange_rate_snapshots.sql", "0021_secure_exchange_rate_snapshots");
      appliedRateSnapshotMigration = true;
    }
    const [{ rateSnapshotFunctionReady }] = await tx`
      SELECT EXISTS (
        SELECT 1 FROM pg_proc
        WHERE oid=to_regprocedure('public.save_exchange_rate_snapshot(uuid,numeric,numeric,numeric,text)')
          AND prosecdef
          AND proconfig @> ARRAY['search_path=""']::text[]
      )
      AND has_function_privilege('authenticated', 'public.save_exchange_rate_snapshot(uuid,numeric,numeric,numeric,text)', 'EXECUTE')
      AND NOT has_function_privilege('anon', 'public.save_exchange_rate_snapshot(uuid,numeric,numeric,numeric,text)', 'EXECUTE')
      AS "rateSnapshotFunctionReady"
    `;
    if (!rateSnapshotFunctionReady) {
      if (appliedRateSnapshotMigration) throw new Error("Exchange-rate snapshot RPC verification failed after apply.");
      throw new Error("Exchange-rate snapshot RPC exists but its security settings are incomplete; refusing automatic repair.");
    }
    console.log("[db:migrate] Exchange-rate snapshot RPC is secured.");

    const [{ cardPaymentFunctionExists }] = await tx`
      SELECT EXISTS (
        SELECT 1 FROM pg_proc
        WHERE oid=to_regprocedure('public.record_credit_card_installment_payment(uuid,integer,numeric,date,text,text,text,text)')
          AND prosecdef AND proconfig @> ARRAY['search_path=""']::text[]
      ) AND coalesce(has_function_privilege('authenticated', to_regprocedure('public.record_credit_card_installment_payment(uuid,integer,numeric,date,text,text,text,text)'), 'EXECUTE'), false)
        AND NOT coalesce(has_function_privilege('anon', to_regprocedure('public.record_credit_card_installment_payment(uuid,integer,numeric,date,text,text,text,text)'), 'EXECUTE'), true)
        AS "cardPaymentFunctionExists"
    `;
    let appliedCardPaymentMigration = false;
    if (!cardPaymentFunctionExists) {
      await applyMigration(tx, "0022_record_credit_card_installment_payment.sql", "0022_record_credit_card_installment_payment");
      appliedCardPaymentMigration = true;
    }
    const [{ cardPaymentFunctionReady }] = await tx`
      SELECT EXISTS (
        SELECT 1 FROM pg_proc
        WHERE oid=to_regprocedure('public.record_credit_card_installment_payment(uuid,integer,numeric,date,text,text,text,text)')
          AND prosecdef
          AND proconfig @> ARRAY['search_path=""']::text[]
      )
      AND has_function_privilege('authenticated', 'public.record_credit_card_installment_payment(uuid,integer,numeric,date,text,text,text,text)', 'EXECUTE')
      AND NOT has_function_privilege('anon', 'public.record_credit_card_installment_payment(uuid,integer,numeric,date,text,text,text,text)', 'EXECUTE')
      AS "cardPaymentFunctionReady"
    `;
    if (!cardPaymentFunctionReady) {
      if (appliedCardPaymentMigration) throw new Error("Credit-card payment RPC verification failed after apply.");
      throw new Error("Credit-card payment RPC exists but its security settings are incomplete; refusing automatic repair.");
    }
    console.log("[db:migrate] Credit-card payment RPC is secured.");

    const [{ accessSchemaReady }] = await tx`
      SELECT to_regclass('public.authorized_emails') IS NOT NULL
        AND to_regclass('public.plan_entitlements') IS NOT NULL
        AND to_regprocedure('public.get_current_access()') IS NOT NULL
        AND to_regprocedure('public.set_authorized_email(text,boolean)') IS NOT NULL
        AND EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='work_records' AND policyname IN ('access scoped work record writes','owner operational work record writes','free core work record writes'))
        AND (to_regclass('public.bank_accounts') IS NULL OR EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='bank_accounts' AND policyname='premium owner manages bank accounts'))
        AND has_function_privilege('authenticated', 'public.get_current_access()', 'EXECUTE')
        AND NOT has_function_privilege('anon', 'public.get_current_access()', 'EXECUTE')
        AS "accessSchemaReady"
    `;
    if (!accessSchemaReady) {
      await applyMigration(tx, "0023_user_access_and_premium.sql", "0023_user_access_and_premium");
    } else {
      console.log("[db:migrate] Account access and premium entitlement schema are already secured.");
    }

    const [{ profileTriggerNeedsRepair }] = await tx`
      SELECT NOT EXISTS (
        SELECT 1 FROM pg_proc
        WHERE oid=to_regprocedure('public.assign_and_validate_business_profile()')
          AND prosrc LIKE '%IF TG_TABLE_NAME = ''transactions'' THEN%'
          AND prosrc NOT LIKE '%TG_TABLE_NAME = ''transactions'' AND NEW.job_record_id%'
      ) AS "profileTriggerNeedsRepair"
    `;
    if (profileTriggerNeedsRepair) {
      await applyMigration(tx, "0024_fix_profile_trigger_job_record_id.sql", "0024_fix_profile_trigger_job_record_id");
    } else {
      console.log("[db:migrate] Business-profile trigger safely branches by table.");
    }

    const [{ planSchemaReady }] = await tx`
      SELECT to_regclass('public.plan_pricing') IS NOT NULL
        AND to_regclass('public.plan_campaigns') IS NOT NULL
        AND to_regprocedure('public.get_plan_catalog()') IS NOT NULL
        AND to_regprocedure('public.list_plan_campaigns()') IS NOT NULL
        AND to_regprocedure('public.save_plan_campaign(uuid,text,text,integer,text,timestamptz,timestamptz,boolean)') IS NOT NULL
        AS "planSchemaReady"
    `;
    if (!planSchemaReady) {
      await applyMigration(tx, "0025_plan_pricing_and_campaigns.sql", "0025_plan_pricing_and_campaigns");
    } else {
      console.log("[db:migrate] Plan pricing and admin campaigns are already secured.");
    }

    const [{ usageSchemaReady }] = await tx`
      SELECT to_regclass('public.app_usage_events') IS NOT NULL
        AND to_regprocedure('public.record_app_usage(text,text)') IS NOT NULL
        AND to_regprocedure('public.admin_usage_summary()') IS NOT NULL
        AS "usageSchemaReady"
    `;
    if (!usageSchemaReady) {
      await applyMigration(tx, "0026_admin_usage_analytics.sql", "0026_admin_usage_analytics");
    } else {
      console.log("[db:migrate] Admin usage analytics are already secured.");
    }
    const [{ freeCoreAccessReady }] = await tx`
      SELECT
        coalesce(pg_get_functiondef(to_regprocedure('public.is_team_usta()')), '') ILIKE '%has_full_access()%'
        AND NOT coalesce(pg_get_functiondef(to_regprocedure('public.is_team_usta()')), '') ILIKE '%current_team() = auth.uid()%'
        AND EXISTS (
          SELECT 1 FROM pg_policies
          WHERE schemaname='public' AND tablename='work_records'
            AND policyname='free core work record writes'
        )
        AND EXISTS (
          SELECT 1 FROM pg_policies
          WHERE schemaname='public' AND tablename='customers'
            AND policyname='plan scoped customers'
        )
        AND EXISTS (
          SELECT 1 FROM pg_policies
          WHERE schemaname='public' AND tablename='transactions'
            AND policyname='plan scoped transactions'
        )
        AND EXISTS (
          SELECT 1 FROM pg_policies
          WHERE schemaname='public' AND tablename='expenses'
            AND policyname='plan scoped expenses'
        )
        AND EXISTS (
          SELECT 1 FROM pg_policies
          WHERE schemaname='public' AND tablename='business_profiles'
            AND policyname='free owner reads own business profile'
        )
        AND coalesce(pg_get_functiondef(to_regprocedure('public.bill_job(uuid)')), '') ILIKE '%public.current_team() = auth.uid()%'
        AND coalesce(pg_get_functiondef(to_regprocedure('public.get_plan_catalog()')), '') ILIKE '%Panel, işler, cari hesap%'
        AND EXISTS (
          SELECT 1 FROM pg_policies
          WHERE schemaname='public' AND tablename='debt_records'
            AND policyname='premium owner manages debt records'
            AND coalesce(qual,'') ILIKE '%has_full_access%'
        )
        AND EXISTS (
          SELECT 1 FROM pg_policies
          WHERE schemaname='public' AND tablename='credit_card_records'
            AND policyname='premium owner manages credit card records'
            AND coalesce(qual,'') ILIKE '%has_full_access%'
        )
        AND (
          SELECT count(*) = CASE WHEN to_regclass('public.bank_accounts') IS NULL THEN 5 ELSE 9 END
          FROM pg_trigger
          WHERE NOT tgisinternal
            AND tgname='require_premium_financial_module'
            AND tgrelid = ANY(ARRAY[
              to_regclass('public.bank_accounts'), to_regclass('public.bank_transactions'),
              to_regclass('public.bank_connections'), to_regclass('public.bank_documents'),
              to_regclass('public.debt_records'), to_regclass('public.debt_installments'),
              to_regclass('public.debt_payments'), to_regclass('public.debt_payment_promises'),
              to_regclass('public.credit_card_records')
            ])
        ) AS "freeCoreAccessReady"
    `;
    if (!freeCoreAccessReady) {
      await applyMigration(tx, "0027_free_core_modules_premium_finance.sql", "0027_free_core_modules_premium_finance");
    } else {
      console.log("[db:migrate] Free core access and premium finance gates are already secured.");
    }
    const [{ freeLiteAccessReady }] = await tx`
      SELECT EXISTS (
        SELECT 1 FROM pg_policies
        WHERE schemaname='public' AND tablename='work_records'
          AND policyname='free core work record writes'
      ) AND to_regprocedure('public.is_team_usta()') IS NOT NULL
        AND coalesce(pg_get_functiondef(to_regprocedure('public.is_team_usta()')), '') NOT ILIKE '%current_team() = auth.uid()%'
        AS "freeLiteAccessReady"
    `;
    if (!freeLiteAccessReady) {
      await applyMigration(tx, "0028_free_lite_with_premium_modules.sql", "0028_free_lite_with_premium_modules");
    } else {
      console.log("[db:migrate] Free plan boundaries are already secured.");
    }

    const [{ adminGrantsReady }] = await tx`
      SELECT to_regclass('public.admin_plan_grants') IS NOT NULL
        AND to_regclass('public.admin_plan_grant_events') IS NOT NULL
        AND to_regprocedure('public.admin_list_user_plan_access(text)') IS NOT NULL
        AND to_regprocedure('public.admin_set_user_premium(uuid,text,text,integer,text)') IS NOT NULL
        AND to_regprocedure('public.admin_list_plan_grant_events(integer)') IS NOT NULL
        AND coalesce(pg_get_functiondef(to_regprocedure('public.has_full_access()')), '') ILIKE '%admin_plan_grants%'
        AS "adminGrantsReady"
    `;
    if (!adminGrantsReady) {
      await applyMigration(tx, "0030_admin_premium_grants_and_free_plan.sql", "0030_admin_premium_grants_and_free_plan");
    } else {
      console.log("[db:migrate] Admin complimentary Premium grants are already secured.");
    }

    const [{ freeFeatureControlsReady }] = await tx`
      SELECT to_regclass('public.free_feature_access') IS NOT NULL
        AND to_regprocedure('public.get_current_feature_access()') IS NOT NULL
        AND to_regprocedure('public.admin_list_free_features()') IS NOT NULL
        AND to_regprocedure('public.admin_set_free_feature(text,boolean)') IS NOT NULL
        AND to_regprocedure('public.require_enabled_module_write()') IS NOT NULL
        AND to_regprocedure('public.require_enabled_work_record_write()') IS NOT NULL
        AND EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='work_records' AND policyname='admin feature scoped work record writes')
        AND EXISTS (SELECT 1 FROM pg_trigger WHERE tgrelid='public.work_records'::regclass AND tgname='require_enabled_work_record_write' AND NOT tgisinternal)
        AND (to_regclass('public.bank_accounts') IS NULL OR EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='bank_accounts' AND coalesce(qual,'') ILIKE '%has_module_access%'))
        AS "freeFeatureControlsReady"
    `;
    if (!freeFeatureControlsReady) {
      await applyMigration(tx, "0032_admin_free_feature_controls.sql", "0032_admin_free_feature_controls");
    } else {
      console.log("[db:migrate] Admin free-feature controls are already secured.");
    }

    const [{ auditEventsReady }] = await tx`
      SELECT to_regclass('public.audit_events') IS NOT NULL
        AND to_regprocedure('public.capture_audit_event()') IS NOT NULL
        AND EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='audit_events' AND policyname='team owner reads audit events' AND cmd='SELECT')
        AND (SELECT count(*)=CASE WHEN to_regclass('public.bank_accounts') IS NULL THEN 8 ELSE 9 END FROM pg_trigger WHERE NOT tgisinternal AND tgname IN (
          'audit_event_customers', 'audit_event_transactions', 'audit_event_expenses',
          'audit_event_work_records', 'audit_event_debt_records', 'audit_event_debt_installments',
          'audit_event_debt_payments', 'audit_event_credit_card_records', 'audit_event_bank_accounts'
        )) AS "auditEventsReady"
    `;
    if (!auditEventsReady) {
      await applyMigration(tx, "0033_immutable_audit_events.sql", "0033_immutable_audit_events");
    } else {
      console.log("[db:migrate] Operational audit trail and access controls are ready.");
    }

    const [{ expenseSubfeaturesReady }] = await tx`
      SELECT to_regprocedure('public.require_enabled_expense_subfeature()') IS NOT NULL
        AND to_regprocedure('public.require_enabled_expense_budget_write()') IS NOT NULL
        AND EXISTS (SELECT 1 FROM pg_trigger WHERE tgrelid='public.expenses'::regclass AND tgname='require_enabled_expense_subfeature' AND NOT tgisinternal)
        AND EXISTS (SELECT 1 FROM pg_trigger WHERE tgrelid='public.work_records'::regclass AND tgname='require_enabled_expense_budget_write' AND NOT tgisinternal)
        AND (SELECT count(*)=7 FROM public.free_feature_access WHERE feature_key IN (
          'gider_yakit','gider_yemek','gider_hirdavat','gider_vergi','gider_fis','gider_is_baglantisi','gider_butce'
        )) AS "expenseSubfeaturesReady"
    `;
    if (!expenseSubfeaturesReady) {
      await applyMigration(tx, "0034_free_feature_subcontrols.sql", "0034_free_feature_subcontrols");
    } else {
      console.log("[db:migrate] Expense subfeature controls are already secured.");
    }

    const [{ customerCreditControlsReady }] = await tx`
      SELECT to_regprocedure('public.require_enabled_customer_credit_controls()') IS NOT NULL
        AND EXISTS (SELECT 1 FROM pg_trigger WHERE tgrelid='public.customers'::regclass AND tgname='require_enabled_customer_credit_controls' AND NOT tgisinternal)
        AND EXISTS (SELECT 1 FROM public.free_feature_access WHERE feature_key='cari_kredi_kontrolu') AS "customerCreditControlsReady"
    `;
    if (!customerCreditControlsReady) {
      await applyMigration(tx, "0035_cari_credit_controls.sql", "0035_cari_credit_controls");
    } else {
      console.log("[db:migrate] Customer credit control subfeature is already secured.");
    }

    const [{ adminSubfeatureMatrixReady }] = await tx`
      SELECT to_regprocedure('public.admin_set_free_feature(text,boolean)') IS NOT NULL
        AND (SELECT count(*)=5 FROM public.free_feature_access WHERE feature_key IN (
          'panel_finans_grafik','isler_kar_marji','randevu_rota','puantaj_csv','hesaplayici_gecmis'
        )) AS "adminSubfeatureMatrixReady"
    `;
    if (!adminSubfeatureMatrixReady) {
      await applyMigration(tx, "0037_admin_subfeature_matrix.sql", "0037_admin_subfeature_matrix");
    } else {
      console.log("[db:migrate] Detailed module feature matrix is already ready.");
    }

    const [{ creditCardSubfeaturesReady }] = await tx`
      SELECT to_regprocedure('public.require_credit_card_subfeature_access()') IS NOT NULL
        AND pg_get_functiondef(to_regprocedure('public.admin_set_free_feature(text,boolean)')) ILIKE '%taksit_kart_ekleme%'
        AND (SELECT count(*)=3 FROM public.free_feature_access WHERE feature_key IN (
          'taksit_kart_ekleme','taksit_plan_ekleme','taksit_odeme_kaydi'
        ))
        AND EXISTS (SELECT 1 FROM pg_trigger WHERE tgrelid='public.credit_card_records'::regclass AND tgname='require_credit_card_subfeature_access' AND NOT tgisinternal)
        AS "creditCardSubfeaturesReady"
    `;
    if (!creditCardSubfeaturesReady) {
      await applyMigration(tx, "0040_credit_card_subfeature_access.sql", "0040_credit_card_subfeature_access");
    } else {
      console.log("[db:migrate] Credit-card subfeature controls are already secured.");
    }

    const [{ selfSignupOwnersReady }] = await tx`
      SELECT pg_get_functiondef(to_regprocedure('public.handle_new_user()')) ILIKE '%@saha.local%'
        AND NOT EXISTS (
          SELECT 1
          FROM public.user_roles ur
          JOIN public.profiles p ON p.id=ur.user_id
          JOIN auth.users u ON u.id=p.id
          WHERE ur.role='cirak'
            AND p.team_id=p.id
            AND lower(coalesce(u.email,'')) NOT LIKE '%@saha.local'
        ) AS "selfSignupOwnersReady"
    `;
    if (!selfSignupOwnersReady) {
      await applyMigration(tx, "0035_self_signup_workspace_owners.sql", "0035_self_signup_workspace_owners");
    } else {
      console.log("[db:migrate] Self-signups are workspace owners; employee accounts remain apprentices.");
    }

    const [{ adminRoleManagementReady }] = await tx`
      SELECT to_regprocedure('public.admin_list_authorized_emails()') IS NOT NULL
        AND to_regprocedure('public.admin_set_email_admin(text,boolean)') IS NOT NULL
        AND pg_get_functiondef(to_regprocedure('public.admin_set_email_admin(text,boolean)')) ILIKE '%target_is_admin%'
        AND pg_get_functiondef(to_regprocedure('public.set_authorized_email(text,boolean)')) ILIKE '%a.is_admin%'
        AS "adminRoleManagementReady"
    `;
    if (!adminRoleManagementReady) {
      await applyMigration(tx, "0036_admin_role_assignment.sql", "0036_admin_role_assignment");
    } else {
      console.log("[db:migrate] Admin role management is already secured.");
    }

    const [{ invitedAdminAssignmentReady }] = await tx`
      SELECT obj_description(
        to_regprocedure('public.admin_set_email_admin(text,boolean)'),
        'pg_proc'
      ) = 'admin role assignment supports invited emails' AS "invitedAdminAssignmentReady"
    `;
    if (!invitedAdminAssignmentReady) {
      await applyMigration(tx, "0039_admin_invited_email_assignment.sql", "0039_admin_invited_email_assignment");
    } else {
      console.log("[db:migrate] Admin role assignment supports invited email addresses.");
    }

    const [{ abdullah586AdminReady }] = await tx`
      SELECT EXISTS (
        SELECT 1 FROM public.authorized_emails
        WHERE email='abdullahkurban586@gmail.com' AND enabled AND is_admin
      ) AND NOT EXISTS (
        SELECT 1 FROM auth.users u
        WHERE lower(u.email)='abdullahkurban586@gmail.com'
          AND u.email_confirmed_at IS NOT NULL
          AND NOT EXISTS (
            SELECT 1 FROM public.user_roles ur
            WHERE ur.user_id=u.id AND ur.role='usta'::public.app_role
          )
      ) AS "abdullah586AdminReady"
    `;
    if (!abdullah586AdminReady) {
      await applyMigration(tx, "0047_restore_abdullah586_admin_access.sql", "0047_restore_abdullah586_admin_access");
    } else {
      console.log("[db:migrate] Abdullah586 administrator access is ready.");
    }

    const [{ authorizedModuleAccessReady }] = await tx`
      SELECT to_regclass('public.authorized_email_module_access') IS NOT NULL
        AND to_regprocedure('public.get_current_module_access()') IS NOT NULL
        AND to_regprocedure('public.admin_list_authorized_module_access()') IS NOT NULL
        AND to_regprocedure('public.admin_set_authorized_module_access(text,text,boolean)') IS NOT NULL
        AND to_regprocedure('public.admin_delete_authorized_email(text)') IS NOT NULL
        AS "authorizedModuleAccessReady"
    `;
    if (!authorizedModuleAccessReady) {
      await applyMigration(tx, "0041_authorized_email_module_permissions.sql", "0041_authorized_email_module_permissions");
    } else {
      console.log("[db:migrate] Per-account module permissions and safe authorization deletion are ready.");
    }

    const [{ pendingEmailAuthorizationReady }] = await tx`
      SELECT pg_get_functiondef(to_regprocedure('public.set_authorized_email(text,boolean)')) NOT ILIKE '%Önce bu e-posta ile kayıtlı, doğrulanmış bir hesap olmalı.%'
        AS "pendingEmailAuthorizationReady"
    `;
    if (!pendingEmailAuthorizationReady) {
      await applyMigration(tx, "0038_pending_email_authorization.sql", "0038_pending_email_authorization");
    } else {
      console.log("[db:migrate] Email authorization can be granted before account registration.");
    }

    const [{ googlePlayBillingReady }] = await tx`
      SELECT to_regclass('public.play_purchases') IS NOT NULL
        AND to_regprocedure('public.record_google_play_purchase(uuid,text,text,text,text,timestamptz)') IS NOT NULL
        AND EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='profiles' AND column_name='is_pro')
        AND EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='profiles' AND column_name='plan_tier')
        AND EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='profiles' AND column_name='subscription_end')
        AND NOT has_table_privilege('authenticated','public.profiles','UPDATE')
        AND has_column_privilege('authenticated','public.profiles','display_name','UPDATE')
        AND NOT has_column_privilege('authenticated','public.profiles','is_pro','UPDATE')
        AND NOT has_column_privilege('authenticated','public.profiles','plan_tier','UPDATE')
        AND NOT has_column_privilege('authenticated','public.profiles','subscription_end','UPDATE')
        AND to_regprocedure('public.get_payment_instructions()') IS NULL
        AND to_regprocedure('public.set_payment_instructions(text,text,text,text)') IS NULL
        AND to_regprocedure('public.start_bank_transfer(text)') IS NULL
        AND to_regprocedure('public.submit_bank_transfer(uuid)') IS NULL
        AND to_regprocedure('public.list_my_bank_transfers()') IS NULL
        AND to_regprocedure('public.admin_list_bank_transfers()') IS NULL
        AND to_regprocedure('public.admin_review_bank_transfer(uuid,boolean,text)') IS NULL
        AND to_regprocedure('public.is_valid_turkish_iban(text)') IS NULL
        AS "googlePlayBillingReady"
    `;
    if (!googlePlayBillingReady) {
      await applyMigration(tx, "0045_google_play_billing.sql", "0045_google_play_billing");
    } else {
      console.log("[db:migrate] Google Play purchase verification schema is ready.");
    }

    const [{ appBrandingReady }] = await tx`
      SELECT to_regclass('public.app_branding') IS NOT NULL
        AND EXISTS (SELECT 1 FROM storage.buckets WHERE id = 'app-branding' AND public)
        AND EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='app_branding' AND policyname='Admins can update app branding')
        AS "appBrandingReady"
    `;
    if (!appBrandingReady) {
      await applyMigration(tx, "0046_app_branding.sql", "0046_app_branding");
    } else {
      console.log("[db:migrate] App branding storage and access are ready.");
    }

    await applyMigration(tx, "supabase/security_hardening.sql", "supabase/security_hardening");
    const [{ paymentEmailIndexesReady }] = await tx`
      SELECT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema='public' AND table_name='customers' AND column_name='email'
      ) AND to_regprocedure('public.consume_api_rate_limit(text,integer,integer)') IS NOT NULL
        AND to_regclass('public.idx_transactions_customer_occurred') IS NOT NULL
        AS "paymentEmailIndexesReady"
    `;
    if (!paymentEmailIndexesReady) {
      await applyMigration(tx, "supabase/migrations/202612020001_payment_email_indexes.sql", "payment email and query indexes");
    } else {
      console.log("[db:migrate] Customer email, payment email rate limits and query indexes are ready.");
    }

    const [{ bankVaultRlsReady }] = await tx`
      SELECT NOT EXISTS (
        SELECT 1
        FROM pg_class relation
        JOIN pg_namespace schema ON schema.oid = relation.relnamespace
        WHERE schema.nspname = 'public'
          AND relation.relname = ANY(ARRAY['bank_accounts', 'bank_transactions', 'bank_documents'])
          AND relation.relkind IN ('r', 'p')
          AND (
            NOT relation.relrowsecurity
            OR NOT relation.relforcerowsecurity
            OR (SELECT count(*) FROM pg_policies p WHERE p.schemaname = 'public' AND p.tablename = relation.relname) <> 1
            OR NOT EXISTS (
              SELECT 1 FROM pg_policies p
              WHERE p.schemaname = 'public'
                AND p.tablename = relation.relname
                AND p.policyname = relation.relname || '_owner_only'
                AND p.cmd = 'ALL'
                AND p.roles @> ARRAY['authenticated']::name[]
                AND regexp_replace(coalesce(p.qual, ''), '[[:space:]()]', '', 'g') = 'auth.uid=owner_id'
                AND regexp_replace(coalesce(p.with_check, ''), '[[:space:]()]', '', 'g') = 'auth.uid=owner_id'
            )
          )
      )
      AND (
        to_regclass('public.bank_transactions') IS NULL
        OR NOT EXISTS (
          SELECT 1 FROM information_schema.columns
          WHERE table_schema = 'public' AND table_name = 'bank_transactions' AND column_name = 'amount'
        )
        OR EXISTS (
          SELECT 1 FROM pg_constraint
          WHERE conrelid = to_regclass('public.bank_transactions') AND conname = 'bank_transactions_amount_positive'
        )
      ) AS "bankVaultRlsReady"
    `;
    if (!bankVaultRlsReady) {
      await applyMigration(tx, "supabase/migrations/202612080001_bank_vault_rls.sql", "bank vault row-level security");
    } else {
      console.log("[db:migrate] Bank vault row-level security is ready.");
    }
    await applyMigration(tx, "0048_hash_chained_audit_events.sql", "0048_hash_chained_audit_events");
    await applyMigration(tx, "0049_refresh_module_access.sql", "0049_refresh_module_access");
    await applyMigration(tx, "0050_bank_fields_nullable.sql", "0050_bank_fields_nullable");
    await applyMigration(tx, "0051_preserve_legacy_payments.sql", "0051_preserve_legacy_payments");
    await applyMigration(tx, "supabase/migrations/20261223201208_disable_legacy_premium_transfers.sql", "20261223201208_disable_legacy_premium_transfers");
    await applyMigration(tx, "0052_ai_reports.sql", "0052_ai_reports");
    await applyMigration(tx, "0053_force_row_level_security.sql", "0053_force_row_level_security");
    await applyMigration(tx, "0054_bank_fields_nullable.sql", "0054_bank_fields_nullable");
    await applyMigration(tx, "0055_workshop_shares.sql", "0055_workshop_shares");
    await applyMigration(tx, "0056_budget_envelopes.sql", "0056_budget_envelopes");

  });

  const requiredTables = ["debt_records", "debt_installments", "debt_payments", "debt_payment_promises", "credit_card_records", "business_profiles", "business_profile_audit", "audit_events", "authorized_emails", "plan_entitlements", "admin_plan_grants", "admin_plan_grant_events", "free_feature_access", "plan_pricing", "plan_campaigns", "app_usage_events", "ai_reports", "ai_consents", "ai_usage", "budget_envelopes"];
  const missing = [];
  for (const name of requiredTables) {
    if (!(await tableExists(client, name))) missing.push(name);
  }
  if (missing.length) throw new Error(`Migration verification failed; missing tables: ${missing.join(", ")}`);
  const [{ profileTriggerReady }] = await client`
    SELECT EXISTS (
      SELECT 1 FROM pg_proc
      WHERE oid=to_regprocedure('public.assign_and_validate_business_profile()')
        AND prosrc LIKE '%IF TG_TABLE_NAME = ''transactions'' THEN%'
        AND prosrc NOT LIKE '%TG_TABLE_NAME = ''transactions'' AND NEW.job_record_id%'
    ) AS "profileTriggerReady"
  `;
  if (!profileTriggerReady) throw new Error("Business-profile trigger verification failed; work-record inserts may still reference transaction-only fields.");
  const unassigned = await client`
    SELECT
      (SELECT count(*)::int FROM public.work_records WHERE kind <> 'settings' AND profile_id IS NULL) AS work_records,
      (SELECT count(*)::int FROM public.transactions WHERE profile_id IS NULL) AS transactions,
      (SELECT count(*)::int FROM public.expenses WHERE profile_id IS NULL) AS expenses
  `;
  const totals = unassigned[0];
  if (totals && (totals.work_records || totals.transactions || totals.expenses)) {
    throw new Error(`Profile migration verification found unassigned records (work=${totals.work_records}, transactions=${totals.transactions}, expenses=${totals.expenses}).`);
  }
  console.log("[db:migrate] Production schema verified for debt, installments and business profiles.");
} catch (error) {
  console.error(`[db:migrate] Failed: ${error?.code ? `${error.code} ` : ""}${error?.message ?? "unknown database error"}`);
  process.exitCode = 1;
} finally {
  await client.end({ timeout: 5 });
}
