"""Offline checks for the public CLI and sample data."""
from contextlib import closing
from pathlib import Path
from unittest import TestCase, mock
import sqlite3
import json
import bizpilot


class PublicTest(TestCase):
    def test_data_is_sample_only(self):
        app = bizpilot.APP
        data = json.loads((app / 'overview.json').read_text(encoding='utf-8'))
        db_path = app / 'knowledge_base/merchant_pipeline.db'
        with closing(sqlite3.connect(db_path.as_uri() + '?mode=ro', uri=True)) as db:
            for table in ['merchants', 'weekly_sales_metrics', 'kpi_targets', 'visit_follow_up_logs', 'kb_chunks']:
                count = db.execute('SELECT count(*) FROM ' + table).fetchone()[0]
                self.assertEqual(count, data['counts'][table])
            self.assertEqual(db.execute('SELECT DISTINCT contact_person FROM merchants').fetchall(), [('示例人员',)])
            self.assertEqual(db.execute('SELECT DISTINCT bd_name FROM kpi_targets').fetchall(), [('示例人员',)])
            for row in db.execute('SELECT raw_note FROM visit_follow_up_logs'):
                self.assertRegex(row[0], r'^演练记录 \d+ · 内容已隐藏$')

    def test_read_only(self):
        self.assertIn('48', bizpilot.report_for({'op': 'search', 'query': 'M014 本周核销了多少单？'}))
        self.assertIn('M008', bizpilot.report_for({'op': 'card', 'merchant': 'M008'}))
        with self.assertRaises(ValueError):
            bizpilot.report_for({'op': 'write'})

    def test_no_key_no_request(self):
        with mock.patch.object(bizpilot, 'settings', return_value=('', 'example')), \
                mock.patch('urllib.request.build_opener') as opener:
            with self.assertRaises(ValueError):
                bizpilot.analyze('问题', '结果')
            opener.assert_not_called()
        template = Path(bizpilot.ROOT / '.env.example').read_text(encoding='utf-8')
        self.assertIn('\nAIHUBMIX_API_KEY=\n', template)
