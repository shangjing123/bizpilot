-- 本地生活模拟数据。业务表列顺序与分享包一致，旧接口通过视图读取。
CREATE TABLE IF NOT EXISTS merchants (
  merchant_id TEXT PRIMARY KEY,
  merchant_name TEXT NOT NULL CHECK(length(trim(merchant_name))>0),
  category TEXT NOT NULL CHECK(category IN ('餐饮','丽人','休闲娱乐')),
  sub_category TEXT NOT NULL,
  district TEXT NOT NULL,
  contact_person TEXT,
  commission_rate REAL NOT NULL CHECK(commission_rate BETWEEN 0 AND 1),
  stage TEXT NOT NULL CHECK(stage IN ('1_COLD_VISIT','2_ONBOARDING','3_SKU_LISTED','4_WEEKLY_SALES')),
  is_registered INTEGER NOT NULL CHECK(is_registered IN (0,1)),
  poi_claimed INTEGER NOT NULL CHECK(poi_claimed IN (0,1) AND poi_claimed<=is_registered),
  audit_status TEXT,
  audit_reject_reason TEXT,
  sku_count INTEGER NOT NULL CHECK(sku_count>=0),
  main_price_band TEXT,
  has_kol_cooperation INTEGER NOT NULL CHECK(has_kol_cooperation IN (0,1)),
  first_visit_date TEXT NOT NULL CHECK(date(first_visit_date) IS NOT NULL),
  last_follow_up_at TEXT NOT NULL CHECK(date(last_follow_up_at) IS NOT NULL AND date(last_follow_up_at)>=date(first_visit_date)),
  days_stagnant INTEGER NOT NULL CHECK(days_stagnant>=0),
  risk_flag TEXT NOT NULL DEFAULT '正常',
  next_action TEXT NOT NULL,
  UNIQUE(merchant_name,district),
  CHECK(stage<>'1_COLD_VISIT' OR (is_registered=0 AND sku_count=0)),
  CHECK(stage NOT IN ('3_SKU_LISTED','4_WEEKLY_SALES') OR is_registered=1)
) STRICT;
CREATE TABLE IF NOT EXISTS weekly_sales_metrics (
  id INTEGER PRIMARY KEY,
  merchant_id TEXT NOT NULL REFERENCES merchants(merchant_id),
  week_label TEXT NOT NULL,
  exposure_count INTEGER NOT NULL CHECK(exposure_count>=0),
  click_count INTEGER NOT NULL CHECK(click_count BETWEEN 0 AND exposure_count),
  order_count INTEGER NOT NULL CHECK(order_count BETWEEN 0 AND click_count),
  redeemed_orders INTEGER NOT NULL CHECK(redeemed_orders BETWEEN 0 AND order_count),
  redeemed_gmv REAL NOT NULL CHECK(redeemed_gmv>=0),
  redemption_rate REAL NOT NULL CHECK(redemption_rate BETWEEN 0 AND 1),
  refund_rate REAL NOT NULL CHECK(refund_rate BETWEEN 0 AND 1),
  UNIQUE(merchant_id,week_label)
) STRICT;
CREATE UNIQUE INDEX IF NOT EXISTS one_metric_per_week ON weekly_sales_metrics(merchant_id,substr(week_label,1,8));
CREATE TABLE IF NOT EXISTS visit_follow_up_logs (
  log_id INTEGER PRIMARY KEY,
  merchant_id TEXT NOT NULL REFERENCES merchants(merchant_id),
  follow_up_date TEXT NOT NULL CHECK(date(follow_up_date) IS NOT NULL),
  raw_note TEXT NOT NULL,
  extracted_stage TEXT NOT NULL CHECK(extracted_stage IN ('1_COLD_VISIT','2_ONBOARDING','3_SKU_LISTED','4_WEEKLY_SALES')),
  ai_summary TEXT NOT NULL,
  UNIQUE(merchant_id,follow_up_date,raw_note)
) STRICT;
CREATE TABLE IF NOT EXISTS kpi_targets (
  month_label TEXT PRIMARY KEY,
  bd_name TEXT NOT NULL,
  target_active_merchants INTEGER NOT NULL CHECK(target_active_merchants>=0),
  target_new_signed INTEGER NOT NULL CHECK(target_new_signed>=0),
  target_monthly_gmv REAL NOT NULL CHECK(target_monthly_gmv>=0),
  current_day_of_month INTEGER NOT NULL CHECK(current_day_of_month>0),
  total_days_in_month INTEGER NOT NULL CHECK(total_days_in_month BETWEEN 28 AND 31 AND current_day_of_month<=total_days_in_month)
) STRICT;
CREATE TABLE IF NOT EXISTS kb_meta(key TEXT PRIMARY KEY,value TEXT NOT NULL) STRICT;
CREATE TABLE IF NOT EXISTS kb_chunks (
  doc_id TEXT NOT NULL,
  position INTEGER NOT NULL,
  title TEXT NOT NULL,
  section TEXT NOT NULL,
  body TEXT NOT NULL,
  keywords TEXT NOT NULL,
  fingerprint TEXT NOT NULL,
  embedding BLOB,
  PRIMARY KEY(doc_id,position)
) STRICT;
CREATE VIEW IF NOT EXISTS merchant_pipeline AS
 SELECT m.*,m.merchant_id AS id,m.main_price_band AS price_band,m.audit_reject_reason AS review_blocker,
 w.week_label,w.redeemed_orders AS weekly_orders,w.redeemed_gmv AS weekly_gmv,w.order_count,w.redemption_rate,
 round(w.redeemed_orders*1.0/nullif(w.order_count,0),6) AS calculated_rate
 FROM merchants m LEFT JOIN weekly_sales_metrics w ON w.merchant_id=m.merchant_id
 AND substr(w.week_label,1,8)=(SELECT max(substr(week_label,1,8)) FROM weekly_sales_metrics);
CREATE VIEW IF NOT EXISTS follow_up_logs AS SELECT log_id AS id, * FROM visit_follow_up_logs;
CREATE INDEX IF NOT EXISTS merchants_by_stage ON merchants(stage);
CREATE INDEX IF NOT EXISTS logs_by_store ON visit_follow_up_logs(merchant_id,follow_up_date DESC);
