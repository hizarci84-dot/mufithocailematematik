"""weekly_analytics_report modulu icin birim testleri."""

from __future__ import annotations

import sys
import tempfile
import unittest
from datetime import datetime, timedelta, timezone
from pathlib import Path
from types import SimpleNamespace

sys.path.insert(0, str(Path(__file__).resolve().parent))

import weekly_analytics_report as war


def _make_row(dims: list[str], metrics: list[str]) -> SimpleNamespace:
    return SimpleNamespace(
        dimension_values=[SimpleNamespace(value=v) for v in dims],
        metric_values=[SimpleNamespace(value=v) for v in metrics],
    )


class FakeGA4Client:
    """GA4 Data API istemcisini taklit eden test cifti."""

    def __init__(self, fail_custom_topics: bool = False) -> None:
        self.fail_custom_topics = fail_custom_topics
        self.calls: list[str] = []

    def run_report(self, request: object) -> SimpleNamespace:
        dims = [d.name for d in getattr(request, "dimensions", [])]
        key = ",".join(dims) or "overview"
        self.calls.append(key)

        if key == "overview":
            return SimpleNamespace(
                rows=[
                    _make_row([], ["5", "4", "8", "6", "0.75", "14", "625", "44"]),
                    _make_row([], ["3", "3", "5", "3", "0.60", "8", "384", "29"]),
                ]
            )
        if key == "newVsReturning":
            return SimpleNamespace(
                rows=[
                    _make_row(["new", "current"], ["4"]),
                    _make_row(["returning", "current"], ["1"]),
                    _make_row(["returning", "previous"], ["1"]),
                ]
            )
        if key == "date":
            return SimpleNamespace(rows=[_make_row(["20261129"], ["5", "8", "14", "44"])])
        if key == "sessionSourceMedium":
            return SimpleNamespace(
                rows=[_make_row(["ig / social"], ["5", "3", "4", "0.8", "24"])]
            )
        if key == "eventName":
            return SimpleNamespace(rows=[_make_row(["konu_ac"], ["6", "3"])])
        if "customEvent:konu_kodu" in key and "customEvent:konu_basligi" in key:
            if self.fail_custom_topics:
                raise RuntimeError("InvalidArgument: custom dimension propagating")
            return SimpleNamespace(
                rows=[
                    _make_row(
                        ["mat-10-4-1", "<script>Dik Ucgen</script>", "10", "etkinlik"],
                        ["6", "3"],
                    )
                ]
            )
        if "customEvent:filtre_turu" in key:
            return SimpleNamespace(
                rows=[_make_row(["arama", "<img src=x onerror=alert(1)>"], ["2", "1"])]
            )
        return SimpleNamespace(rows=[])


class TestWeeklyAnalyticsReport(unittest.TestCase):
    def test_formatters(self) -> None:
        self.assertEqual(war.format_int_tr(1234), "1.234")
        self.assertEqual(war.format_percent_tr(0.6), "%60")
        self.assertEqual(war.format_percent_tr(0.6667), "%66,7")
        self.assertEqual(war.format_duration_tr(128), "2 dk. 08 sn.")
        self.assertEqual(war.format_duration_tr(45), "45 sn.")
        self.assertEqual(war.format_duration_tr(3665), "1 sa. 01 dk.")
        self.assertEqual(war.format_ga_date_tr("20261129"), "29 Kas 2026")
        self.assertEqual(war.format_delta_text(10, 5), " (+100% · önceki: 5)")
        self.assertEqual(war.format_delta_text(3, 0), " (önceki dönem: 0)")

    def _ensure_ga4_types_module(self) -> None:
        try:
            import google.analytics.data_v1beta.types  # noqa: F401
        except ImportError:
            # Yerel ortamda google-analytics-data yoksa yalnizca test icin hafif tip saplonu ekle
            import types as py_types

            def _ctor(**kwargs: object) -> SimpleNamespace:
                return SimpleNamespace(**kwargs)

            string_filter_cls = type(
                "StringFilter",
                (),
                {
                    "MatchType": SimpleNamespace(EXACT="EXACT"),
                    "__new__": staticmethod(lambda cls, **kw: SimpleNamespace(**kw)),
                },
            )
            filter_cls = type(
                "Filter",
                (),
                {
                    "StringFilter": string_filter_cls,
                    "__new__": staticmethod(lambda cls, **kw: SimpleNamespace(**kw)),
                },
            )
            order_by_cls = type(
                "OrderBy",
                (),
                {
                    "MetricOrderBy": _ctor,
                    "DimensionOrderBy": _ctor,
                    "__new__": staticmethod(lambda cls, **kw: SimpleNamespace(**kw)),
                },
            )
            fake_types = py_types.ModuleType("google.analytics.data_v1beta.types")
            fake_types.DateRange = _ctor
            fake_types.Dimension = _ctor
            fake_types.Metric = _ctor
            fake_types.RunReportRequest = _ctor
            fake_types.Filter = filter_cls
            fake_types.FilterExpression = _ctor
            fake_types.OrderBy = order_by_cls

            google_mod = sys.modules.setdefault("google", py_types.ModuleType("google"))
            analytics_mod = sys.modules.setdefault("google.analytics", py_types.ModuleType("google.analytics"))
            v1_mod = sys.modules.setdefault(
                "google.analytics.data_v1beta",
                py_types.ModuleType("google.analytics.data_v1beta"),
            )
            v1_mod.types = fake_types
            analytics_mod.data_v1beta = v1_mod
            google_mod.analytics = analytics_mod
            sys.modules["google.analytics.data_v1beta.types"] = fake_types

    def test_fetch_and_escape_html(self) -> None:
        self._ensure_ga4_types_module()
        client = FakeGA4Client()
        fixed_now = datetime(2026, 11, 29, 20, 0, tzinfo=timezone(timedelta(hours=3)))
        snap = war.fetch_analytics_snapshot(client, "565699231", days=7, now_tr=fixed_now)
        self.assertEqual(snap.current.active_users, 5)
        self.assertEqual(snap.current.returning_users, 1)
        html_out = war.build_report_html(snap)
        self.assertIn("29 Kas 2026", html_out)
        self.assertNotIn("<script>", html_out)
        self.assertIn("&lt;script&gt;Dik Ucgen&lt;/script&gt;", html_out)
        self.assertNotIn("<img src=x", html_out)

    def test_optional_custom_dimension_failure_is_graceful(self) -> None:
        self._ensure_ga4_types_module()
        client = FakeGA4Client(fail_custom_topics=True)
        fixed_now = datetime(2026, 11, 29, 20, 0, tzinfo=timezone(timedelta(hours=3)))
        snap = war.fetch_analytics_snapshot(client, "565699231", days=7, now_tr=fixed_now)
        self.assertEqual(snap.top_topics, [])
        self.assertTrue(any("Konu detayları" in w for w in snap.warnings))
        html_out = war.build_report_html(snap)
        self.assertIn("Konu detayları sorgusu atlandı", html_out)

    def test_sample_dry_run_writes_utf8_html(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            out_file = Path(tmp) / "preview.html"
            rc = war.main(["--sample", "--dry-run", "--output", str(out_file)])
            self.assertEqual(rc, 0)
            content = out_file.read_text(encoding="utf-8")
            self.assertIn("Müfit Hoca ile Matematik", content)
            self.assertIn("Türkçe Geometri", content)
            self.assertIn("ig / social", content)

    def test_render_empty_table_and_warnings(self) -> None:
        snap = war.AnalyticsSnapshot(
            property_id="565699231",
            period_label="Son 7 gün",
            generated_at="29.11.2026 20:00 TRT",
            warnings=["Konu detayları sorgusu atlandı"],
        )
        html_out = war.build_report_html(snap)
        text_out = war.build_report_text(snap)
        self.assertIn("Konu detayları sorgusu atlandı", html_out)
        self.assertIn("Bu dönemde henüz &#x27;konu_ac&#x27; kırılımı kaydedilmedi.", html_out)
        self.assertIn("Etkin Kullanıcı: 0", text_out)


if __name__ == "__main__":
    unittest.main()
