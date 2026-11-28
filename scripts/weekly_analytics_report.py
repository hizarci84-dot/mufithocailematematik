#!/usr/bin/env python3
"""Google Analytics 4 haftalik kullanim ozeti olusturucu ve Gmail gonderici.

Müfit Hoca ile Matematik (GA4 Mulk ID: 565699231) verilerini Google Analytics
Data API v1 uzerinden ceker, Turkce HTML/metin ozet raporu olusturur ve SMTP
(Gmail Uygulama Sifresi) ile belirlenen e-posta adresine gonderir.
"""

from __future__ import annotations

import argparse
import html
import json
import os
import smtplib
import sys
from dataclasses import dataclass, field
from datetime import datetime, timedelta, timezone
from email.header import Header
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
from pathlib import Path
from typing import Any, Callable, Sequence

TR_TZ = timezone(timedelta(hours=3))
TR_MONTHS = (
    "",
    "Oca",
    "Şub",
    "Mar",
    "Nis",
    "May",
    "Haz",
    "Tem",
    "Ağu",
    "Eyl",
    "Eki",
    "Kas",
    "Ara",
)

EVENT_LABELS: dict[str, str] = {
    "page_view": "Sayfa görüntüleme",
    "session_start": "Oturum başlangıcı",
    "first_visit": "İlk ziyaret",
    "user_engagement": "Etkileşim sinyali",
    "scroll": "Sayfa kaydırma",
    "konu_ac": "Konu animasyonu / etkinliği açma",
    "html_indir": "HTML çalışma kağıdı indirme",
    "portal_tiklama": "Portal / araç tıklama",
    "canli_vitrin": "Canlı vitrin etkileşimi",
    "filtreleme": "Sınıf / tema / arama filtresi",
    "paylasim": "Paylaşım / link kopyalama",
    "kullanim_amaci_ac": "Kullanım amacı penceresi",
    "sosyal_baglanti": "Sosyal medya bağlantısı",
}


@dataclass
class OverviewStats:
    """Genel donem metrik ozeti."""

    active_users: int = 0
    new_users: int = 0
    returning_users: int = 0
    sessions: int = 0
    engaged_sessions: int = 0
    engagement_rate: float = 0.0
    screen_page_views: int = 0
    engagement_duration_sec: float = 0.0
    event_count: int = 0


@dataclass
class AnalyticsSnapshot:
    """Rapor olusturmak icin toplanan tum GA4 tablo ve metrikleri."""

    property_id: str
    period_label: str
    generated_at: str
    current: OverviewStats = field(default_factory=OverviewStats)
    previous: OverviewStats | None = None
    daily_trend: list[list[str]] = field(default_factory=list)
    traffic_sources: list[list[str]] = field(default_factory=list)
    events: list[list[str]] = field(default_factory=list)
    top_topics: list[list[str]] = field(default_factory=list)
    top_portals: list[list[str]] = field(default_factory=list)
    top_downloads: list[list[str]] = field(default_factory=list)
    top_filters: list[list[str]] = field(default_factory=list)
    top_shares: list[list[str]] = field(default_factory=list)
    top_pages: list[list[str]] = field(default_factory=list)
    top_cities: list[list[str]] = field(default_factory=list)
    top_devices: list[list[str]] = field(default_factory=list)
    warnings: list[str] = field(default_factory=list)


def format_int_tr(value: int | float) -> str:
    """Tam sayiyi Turkce binlik ayiracla bicimlendirir."""
    return f"{int(round(value)):,}".replace(",", ".")


def format_percent_tr(ratio: float) -> str:
    """0-1 arasi orani Turkce yuzde olarak bicimlendirir."""
    pct = max(0.0, ratio) * 100.0
    if abs(pct - round(pct)) < 0.05:
        return f"%{int(round(pct))}"
    return f"%{pct:.1f}".replace(".", ",")


def format_duration_tr(seconds: float) -> str:
    """Saniyeyi okunakli dakika ve saniye bicimine cevirir."""
    total_sec = max(0, int(round(seconds)))
    minutes, secs = divmod(total_sec, 60)
    hours, minutes = divmod(minutes, 60)
    if hours > 0:
        return f"{hours} sa. {minutes:02d} dk."
    if minutes > 0:
        return f"{minutes} dk. {secs:02d} sn."
    return f"{secs} sn."


def format_ga_date_tr(yyyymmdd: str) -> str:
    """GA4 YYYYMMDD tarihini Turkce kisa tarihe cevirir."""
    if len(yyyymmdd) != 8 or not yyyymmdd.isdigit():
        return yyyymmdd
    year = int(yyyymmdd[0:4])
    month = int(yyyymmdd[4:6])
    day = int(yyyymmdd[6:8])
    if 1 <= month <= 12:
        return f"{day} {TR_MONTHS[month]} {year}"
    return yyyymmdd


def format_delta_text(current: float, previous: float | None) -> str:
    """Onceki doneme gore degisim bilgisini metin olarak dondurur."""
    if previous is None:
        return ""
    if previous == 0:
        if current == 0:
            return " (önceki dönemle aynı: 0)"
        return " (önceki dönem: 0)"
    diff_pct = ((current - previous) / previous) * 100.0
    sign = "+" if diff_pct > 0 else ""
    return f" ({sign}{diff_pct:.0f}% · önceki: {format_int_tr(previous)})"


def _to_int(raw: str) -> int:
    try:
        return int(float(raw))
    except (TypeError, ValueError):
        return 0


def _to_float(raw: str) -> float:
    try:
        return float(raw)
    except (TypeError, ValueError):
        return 0.0


def _parse_overview_stats(
    totals_row: Sequence[Any] | None,
    returning_users: int,
) -> OverviewStats:
    if not totals_row:
        return OverviewStats(returning_users=returning_users)
    vals = [mv.value for mv in totals_row]
    return OverviewStats(
        active_users=_to_int(vals[0]) if len(vals) > 0 else 0,
        new_users=_to_int(vals[1]) if len(vals) > 1 else 0,
        returning_users=returning_users,
        sessions=_to_int(vals[2]) if len(vals) > 2 else 0,
        engaged_sessions=_to_int(vals[3]) if len(vals) > 3 else 0,
        engagement_rate=_to_float(vals[4]) if len(vals) > 4 else 0.0,
        screen_page_views=_to_int(vals[5]) if len(vals) > 5 else 0,
        engagement_duration_sec=_to_float(vals[6]) if len(vals) > 6 else 0.0,
        event_count=_to_int(vals[7]) if len(vals) > 7 else 0,
    )


def _extract_returning_map(response: Any) -> dict[str, int]:
    """newVsReturning sorgu yanitindan donen kullanici sayilarini date_range adina gore ayirir."""
    result = {"current": 0, "previous": 0}
    for row in getattr(response, "rows", []):
        dims = [d.value for d in row.dimension_values]
        if not dims or dims[0] != "returning":
            continue
        bucket = dims[1] if len(dims) > 1 and dims[1] in result else "current"
        users = _to_int(row.metric_values[0].value) if row.metric_values else 0
        result[bucket] = result.get(bucket, 0) + users
    return result


def _load_ga4_client(sa_raw: str | None):
    """Service Account JSON metni veya dosya yolundan GA4 Data API istemcisi kurar."""
    from google.analytics.data_v1beta import BetaAnalyticsDataClient
    from google.oauth2 import service_account

    if sa_raw:
        stripped = sa_raw.strip()
        if stripped.startswith("{"):
            info = json.loads(stripped)
            creds = service_account.Credentials.from_service_account_info(
                info,
                scopes=["https://www.googleapis.com/auth/analytics.readonly"],
            )
            return BetaAnalyticsDataClient(credentials=creds)
        sa_path = Path(stripped)
        if sa_path.is_file():
            creds = service_account.Credentials.from_service_account_file(
                str(sa_path),
                scopes=["https://www.googleapis.com/auth/analytics.readonly"],
            )
            return BetaAnalyticsDataClient(credentials=creds)
        raise ValueError(
            "GA4_SERVICE_ACCOUNT_JSON gecersiz; JSON icerigi veya mevcut bir dosya yolu olmali."
        )
    return BetaAnalyticsDataClient()


def _run_report_safe(
    client: Any,
    request: Any,
    label: str,
    warnings: list[str],
    required: bool = False,
) -> Any | None:
    """Tek bir GA4 rapor istegini calistirir; opsiyonel sorgular hata verirse raporu bozmadan uyari ekler."""
    try:
        return client.run_report(request)
    except Exception as exc:  # noqa: BLE001 - Google API hata turlerini tek noktadan yakala
        if required:
            raise
        warnings.append(f"{label} sorgusu atlandı ({type(exc).__name__}): {exc}")
        return None


def _event_filter(event_name: str) -> Any:
    from google.analytics.data_v1beta.types import Filter, FilterExpression

    return FilterExpression(
        filter=Filter(
            field_name="eventName",
            string_filter=Filter.StringFilter(
                match_type=Filter.StringFilter.MatchType.EXACT,
                value=event_name,
                case_sensitive=True,
            ),
        )
    )


def _metric_desc_order(metric_name: str) -> Any:
    from google.analytics.data_v1beta.types import OrderBy

    return OrderBy(metric=OrderBy.MetricOrderBy(metric_name=metric_name), desc=True)


def _dim_asc_order(dimension_name: str) -> Any:
    from google.analytics.data_v1beta.types import OrderBy

    return OrderBy(dimension=OrderBy.DimensionOrderBy(dimension_name=dimension_name), desc=False)


def _map_rows(
    response: Any | None,
    formatter: Callable[[list[str], list[str]], list[str]],
) -> list[list[str]]:
    if not response:
        return []
    rows: list[list[str]] = []
    for row in getattr(response, "rows", []):
        dims = [d.value for d in row.dimension_values]
        mets = [m.value for m in row.metric_values]
        rows.append(formatter(dims, mets))
    return rows


def fetch_analytics_snapshot(
    client: Any,
    property_id: str,
    days: int = 7,
    now_tr: datetime | None = None,
) -> AnalyticsSnapshot:
    """GA4 Data API'den son N gunun tum ozet ve alt kirilim verilerini toplar."""
    from google.analytics.data_v1beta.types import DateRange, Dimension, Metric, RunReportRequest

    current_time = now_tr or datetime.now(TR_TZ)
    start_dt = current_time - timedelta(days=days)
    period_label = (
        f"Son {days} gün "
        f"({start_dt.day} {TR_MONTHS[start_dt.month]} – "
        f"{current_time.day} {TR_MONTHS[current_time.month]} {current_time.year})"
    )

    prop = f"properties/{property_id}"
    cur_range = DateRange(name="current", start_date=f"{days}daysAgo", end_date="today")
    prev_range = DateRange(
        name="previous",
        start_date=f"{days * 2}daysAgo",
        end_date=f"{days + 1}daysAgo",
    )
    warnings: list[str] = []

    overview_metrics = [
        Metric(name="activeUsers"),
        Metric(name="newUsers"),
        Metric(name="sessions"),
        Metric(name="engagedSessions"),
        Metric(name="engagementRate"),
        Metric(name="screenPageViews"),
        Metric(name="userEngagementDuration"),
        Metric(name="eventCount"),
    ]

    overview_resp = _run_report_safe(
        client,
        RunReportRequest(
            property=prop,
            metrics=overview_metrics,
            date_ranges=[cur_range, prev_range],
        ),
        "Genel özet",
        warnings,
        required=True,
    )

    ret_resp = _run_report_safe(
        client,
        RunReportRequest(
            property=prop,
            dimensions=[Dimension(name="newVsReturning")],
            metrics=[Metric(name="activeUsers")],
            date_ranges=[cur_range, prev_range],
        ),
        "Geri gelen kullanıcılar",
        warnings,
    )
    ret_map = _extract_returning_map(ret_resp) if ret_resp else {"current": 0, "previous": 0}

    cur_row = overview_resp.rows[0].metric_values if overview_resp and len(overview_resp.rows) > 0 else None
    prev_row = overview_resp.rows[1].metric_values if overview_resp and len(overview_resp.rows) > 1 else None
    cur_stats = _parse_overview_stats(cur_row, ret_map["current"])
    prev_stats = _parse_overview_stats(prev_row, ret_map["previous"]) if prev_row else None

    daily_resp = _run_report_safe(
        client,
        RunReportRequest(
            property=prop,
            dimensions=[Dimension(name="date")],
            metrics=[
                Metric(name="activeUsers"),
                Metric(name="sessions"),
                Metric(name="screenPageViews"),
                Metric(name="eventCount"),
            ],
            date_ranges=[cur_range],
            order_bys=[_dim_asc_order("date")],
            limit=31,
        ),
        "Günlük eğilim",
        warnings,
    )

    sources_resp = _run_report_safe(
        client,
        RunReportRequest(
            property=prop,
            dimensions=[Dimension(name="sessionSourceMedium")],
            metrics=[
                Metric(name="sessions"),
                Metric(name="activeUsers"),
                Metric(name="engagedSessions"),
                Metric(name="engagementRate"),
                Metric(name="eventCount"),
            ],
            date_ranges=[cur_range],
            order_bys=[_metric_desc_order("sessions")],
            limit=10,
        ),
        "Trafik kaynakları",
        warnings,
    )

    events_resp = _run_report_safe(
        client,
        RunReportRequest(
            property=prop,
            dimensions=[Dimension(name="eventName")],
            metrics=[Metric(name="eventCount"), Metric(name="totalUsers")],
            date_ranges=[cur_range],
            order_bys=[_metric_desc_order("eventCount")],
            limit=25,
        ),
        "Etkinlikler",
        warnings,
    )

    topics_resp = _run_report_safe(
        client,
        RunReportRequest(
            property=prop,
            dimensions=[
                Dimension(name="customEvent:konu_kodu"),
                Dimension(name="customEvent:konu_basligi"),
                Dimension(name="customEvent:sinif"),
                Dimension(name="customEvent:tur"),
            ],
            metrics=[Metric(name="eventCount"), Metric(name="totalUsers")],
            date_ranges=[cur_range],
            dimension_filter=_event_filter("konu_ac"),
            order_bys=[_metric_desc_order("eventCount")],
            limit=12,
        ),
        "Konu detayları",
        warnings,
    )

    portals_resp = _run_report_safe(
        client,
        RunReportRequest(
            property=prop,
            dimensions=[
                Dimension(name="customEvent:uygulama_adi"),
                Dimension(name="customEvent:eylem"),
            ],
            metrics=[Metric(name="eventCount"), Metric(name="totalUsers")],
            date_ranges=[cur_range],
            dimension_filter=_event_filter("portal_tiklama"),
            order_bys=[_metric_desc_order("eventCount")],
            limit=10,
        ),
        "Portal ve araç tıklamaları",
        warnings,
    )

    downloads_resp = _run_report_safe(
        client,
        RunReportRequest(
            property=prop,
            dimensions=[
                Dimension(name="customEvent:konu_kodu"),
                Dimension(name="customEvent:dosya_adi"),
            ],
            metrics=[Metric(name="eventCount"), Metric(name="totalUsers")],
            date_ranges=[cur_range],
            dimension_filter=_event_filter("html_indir"),
            order_bys=[_metric_desc_order("eventCount")],
            limit=10,
        ),
        "HTML indirmeleri",
        warnings,
    )

    filters_resp = _run_report_safe(
        client,
        RunReportRequest(
            property=prop,
            dimensions=[
                Dimension(name="customEvent:filtre_turu"),
                Dimension(name="customEvent:deger"),
            ],
            metrics=[Metric(name="eventCount"), Metric(name="totalUsers")],
            date_ranges=[cur_range],
            dimension_filter=_event_filter("filtreleme"),
            order_bys=[_metric_desc_order("eventCount")],
            limit=10,
        ),
        "Filtreleme dağılımı",
        warnings,
    )

    shares_resp = _run_report_safe(
        client,
        RunReportRequest(
            property=prop,
            dimensions=[
                Dimension(name="customEvent:hedef"),
                Dimension(name="customEvent:yontem"),
            ],
            metrics=[Metric(name="eventCount"), Metric(name="totalUsers")],
            date_ranges=[cur_range],
            dimension_filter=_event_filter("paylasim"),
            order_bys=[_metric_desc_order("eventCount")],
            limit=10,
        ),
        "Paylaşım dağılımı",
        warnings,
    )

    pages_resp = _run_report_safe(
        client,
        RunReportRequest(
            property=prop,
            dimensions=[Dimension(name="pagePath"), Dimension(name="pageTitle")],
            metrics=[
                Metric(name="screenPageViews"),
                Metric(name="activeUsers"),
                Metric(name="userEngagementDuration"),
            ],
            date_ranges=[cur_range],
            order_bys=[_metric_desc_order("screenPageViews")],
            limit=10,
        ),
        "Sayfalar",
        warnings,
    )

    cities_resp = _run_report_safe(
        client,
        RunReportRequest(
            property=prop,
            dimensions=[Dimension(name="country"), Dimension(name="city")],
            metrics=[Metric(name="activeUsers"), Metric(name="sessions")],
            date_ranges=[cur_range],
            order_bys=[_metric_desc_order("activeUsers")],
            limit=10,
        ),
        "Şehir dağılımı",
        warnings,
    )

    devices_resp = _run_report_safe(
        client,
        RunReportRequest(
            property=prop,
            dimensions=[
                Dimension(name="deviceCategory"),
                Dimension(name="operatingSystem"),
                Dimension(name="browser"),
            ],
            metrics=[Metric(name="activeUsers"), Metric(name="sessions")],
            date_ranges=[cur_range],
            order_bys=[_metric_desc_order("activeUsers")],
            limit=10,
        ),
        "Cihaz ve tarayıcı dağılımı",
        warnings,
    )

    return AnalyticsSnapshot(
        property_id=property_id,
        period_label=period_label,
        generated_at=current_time.strftime("%d.%m.%Y %H:%M TRT"),
        current=cur_stats,
        previous=prev_stats,
        daily_trend=_map_rows(
            daily_resp,
            lambda d, m: [
                format_ga_date_tr(d[0]),
                format_int_tr(_to_int(m[0])),
                format_int_tr(_to_int(m[1])),
                format_int_tr(_to_int(m[2])),
                format_int_tr(_to_int(m[3])),
            ],
        ),
        traffic_sources=_map_rows(
            sources_resp,
            lambda d, m: [
                d[0],
                format_int_tr(_to_int(m[0])),
                format_int_tr(_to_int(m[1])),
                format_percent_tr(_to_float(m[3])),
                format_int_tr(_to_int(m[4])),
            ],
        ),
        events=_map_rows(
            events_resp,
            lambda d, m: [
                d[0],
                EVENT_LABELS.get(d[0], "Diğer etkinlik"),
                format_int_tr(_to_int(m[0])),
                format_int_tr(_to_int(m[1])),
            ],
        ),
        top_topics=_map_rows(
            topics_resp,
            lambda d, m: [
                d[0],
                d[1],
                d[2],
                d[3],
                format_int_tr(_to_int(m[0])),
                format_int_tr(_to_int(m[1])),
            ],
        ),
        top_portals=_map_rows(
            portals_resp,
            lambda d, m: [d[0], d[1], format_int_tr(_to_int(m[0])), format_int_tr(_to_int(m[1]))],
        ),
        top_downloads=_map_rows(
            downloads_resp,
            lambda d, m: [d[0], d[1], format_int_tr(_to_int(m[0])), format_int_tr(_to_int(m[1]))],
        ),
        top_filters=_map_rows(
            filters_resp,
            lambda d, m: [d[0], d[1], format_int_tr(_to_int(m[0])), format_int_tr(_to_int(m[1]))],
        ),
        top_shares=_map_rows(
            shares_resp,
            lambda d, m: [d[0], d[1], format_int_tr(_to_int(m[0])), format_int_tr(_to_int(m[1]))],
        ),
        top_pages=_map_rows(
            pages_resp,
            lambda d, m: [
                d[0],
                d[1],
                format_int_tr(_to_int(m[0])),
                format_int_tr(_to_int(m[1])),
                format_duration_tr(_to_float(m[2]) / max(1, _to_int(m[1]))),
            ],
        ),
        top_cities=_map_rows(
            cities_resp,
            lambda d, m: [f"{d[1]} ({d[0]})", format_int_tr(_to_int(m[0])), format_int_tr(_to_int(m[1]))],
        ),
        top_devices=_map_rows(
            devices_resp,
            lambda d, m: [f"{d[0]} · {d[1]} / {d[2]}", format_int_tr(_to_int(m[0])), format_int_tr(_to_int(m[1]))],
        ),
        warnings=warnings,
    )


def render_html_table(
    headers: Sequence[str],
    rows: Sequence[Sequence[str]],
    right_aligned_cols: set[int] | None = None,
    code_cols: set[int] | None = None,
    empty_message: str = "Bu dönem için kayıtlı veri bulunmuyor.",
) -> str:
    """E-posta uyumlu satir ici CSS'li ve HTML-kacisli tablo olusturur."""
    right_cols = right_aligned_cols or set()
    mono_cols = code_cols or set()
    if not rows:
        return (
            '<div style="padding:12px 14px;border:1px solid #e2e8f0;border-radius:8px;'
            f'background-color:#f8fafc;color:#64748b;font-size:13px;">{html.escape(empty_message)}</div>'
        )

    th_cells = []
    for idx, head in enumerate(headers):
        align = "right" if idx in right_cols else "left"
        th_cells.append(
            f'<th align="{align}" style="border:1px solid #e2e8f0;padding:9px 10px;'
            f'color:#475569;font-size:12px;font-weight:700;background-color:#f8fafc;">'
            f"{html.escape(head)}</th>"
        )

    tr_blocks = [f'<tr>{"".join(th_cells)}</tr>']
    for r_idx, row in enumerate(rows):
        bg = ' style="background-color:#f8fafc;"' if r_idx % 2 == 1 else ""
        td_cells = []
        for c_idx, cell in enumerate(row):
            align = "right" if c_idx in right_cols else "left"
            safe_val = html.escape(str(cell))
            content = (
                f'<code style="font-family:Consolas,monospace;font-size:12px;'
                f'background:#f1f5f9;padding:1px 5px;border-radius:4px;">{safe_val}</code>'
                if c_idx in mono_cols
                else safe_val
            )
            td_cells.append(
                f'<td align="{align}" style="border:1px solid #e2e8f0;padding:8px 10px;'
                f'font-size:13px;color:#1e293b;">{content}</td>'
            )
        tr_blocks.append(f'<tr{bg}>{"".join(td_cells)}</tr>')

    return (
        '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" '
        'style="border-collapse:collapse;border:1px solid #e2e8f0;">'
        f'{"".join(tr_blocks)}</table>'
    )


def _section_heading(title: str) -> str:
    return (
        f'<h2 style="margin:24px 0 10px 0;font-size:15px;color:#0f172a;'
        f'border-bottom:2px solid #e2e8f0;padding-bottom:5px;">{html.escape(title)}</h2>'
    )


def build_report_html(snapshot: AnalyticsSnapshot) -> str:
    """GA4 anlik goruntusunden duyarli, satir ici CSS'li Turkce HTML e-postasi uretir."""
    cur = snapshot.current
    prev = snapshot.previous
    avg_user_sec = cur.engagement_duration_sec / max(1, cur.active_users)
    avg_sess_sec = cur.engagement_duration_sec / max(1, cur.sessions)

    overview_rows = [
        [
            "Etkin Kullanıcı",
            f"{format_int_tr(cur.active_users)}{format_delta_text(cur.active_users, prev.active_users if prev else None)}",
        ],
        [
            "Yeni / Geri Gelen Kullanıcı",
            f"{format_int_tr(cur.new_users)} yeni · {format_int_tr(cur.returning_users)} geri gelen",
        ],
        [
            "Oturumlar (Etkileşim Oranı)",
            f"{format_int_tr(cur.sessions)} oturum ({format_percent_tr(cur.engagement_rate)} · "
            f"{format_int_tr(cur.engaged_sessions)} etkileşimli)",
        ],
        [
            "Sayfa Görüntüleme",
            f"{format_int_tr(cur.screen_page_views)}{format_delta_text(cur.screen_page_views, prev.screen_page_views if prev else None)}",
        ],
        [
            "Ort. Etkileşim Süresi (Kullanıcı / Oturum)",
            f"{format_duration_tr(avg_user_sec)} / {format_duration_tr(avg_sess_sec)}",
        ],
        [
            "Toplam Etkinlik",
            f"{format_int_tr(cur.event_count)}{format_delta_text(cur.event_count, prev.event_count if prev else None)}",
        ],
    ]

    sections = [
        _section_heading("1. Genel Özet (Önceki Dönemle Karşılaştırmalı)"),
        render_html_table(["Metrik", "Değer"], overview_rows, right_aligned_cols={1}),
        _section_heading("2. Günlük Trafik Eğilimi"),
        render_html_table(
            ["Tarih", "Kullanıcı", "Oturum", "Görüntüleme", "Etkinlik"],
            snapshot.daily_trend,
            right_aligned_cols={1, 2, 3, 4},
        ),
        _section_heading("3. Trafik Kaynakları (Oturum Kaynağı / Aracısı)"),
        render_html_table(
            ["Kaynak / Aracı", "Oturum", "Kullanıcı", "Etkileşim", "Etkinlik"],
            snapshot.traffic_sources,
            right_aligned_cols={1, 2, 3, 4},
            code_cols={0},
        ),
        _section_heading("4. Site İçi Etkinlikler"),
        render_html_table(
            ["Etkinlik Kodu", "Açıklama", "Sayı", "Kullanıcı"],
            snapshot.events,
            right_aligned_cols={2, 3},
            code_cols={0},
        ),
        _section_heading("5. Açılan Konular (konu_ac)"),
        render_html_table(
            ["Konu Kodu", "Konu Başlığı", "Sınıf", "Tür", "Açılma", "Kullanıcı"],
            snapshot.top_topics,
            right_aligned_cols={4, 5},
            code_cols={0},
            empty_message="Bu dönemde henüz 'konu_ac' kırılımı kaydedilmedi.",
        ),
        _section_heading("6. Portal ve Etkileşimli Araç Tıklamaları (portal_tiklama)"),
        render_html_table(
            ["Uygulama / Araç", "Eylem", "Sayı", "Kullanıcı"],
            snapshot.top_portals,
            right_aligned_cols={2, 3},
            empty_message="Bu dönemde 'portal_tiklama' kaydı yok.",
        ),
        _section_heading("7. İndirmeler, Filtreler ve Paylaşımlar"),
        '<div style="font-size:12px;font-weight:700;color:#475569;margin:6px 0 4px 0;">HTML İndirmeleri (html_indir)</div>',
        render_html_table(
            ["Konu Kodu", "Dosya Adı", "İndirme", "Kullanıcı"],
            snapshot.top_downloads,
            right_aligned_cols={2, 3},
            code_cols={0, 1},
            empty_message="Bu dönemde HTML indirme kaydı yok.",
        ),
        '<div style="font-size:12px;font-weight:700;color:#475569;margin:12px 0 4px 0;">Kullanılan Filtreler (filtreleme)</div>',
        render_html_table(
            ["Filtre Türü", "Seçilen Değer", "Kullanım", "Kullanıcı"],
            snapshot.top_filters,
            right_aligned_cols={2, 3},
            code_cols={0},
            empty_message="Bu dönemde filtreleme kaydı yok.",
        ),
        '<div style="font-size:12px;font-weight:700;color:#475569;margin:12px 0 4px 0;">Paylaşımlar (paylasim)</div>',
        render_html_table(
            ["Hedef", "Yöntem", "Sayı", "Kullanıcı"],
            snapshot.top_shares,
            right_aligned_cols={2, 3},
            code_cols={1},
            empty_message="Bu dönemde paylaşım kaydı yok.",
        ),
        _section_heading("8. Popüler Sayfalar"),
        render_html_table(
            ["Sayfa Yolu", "Başlık", "Görüntüleme", "Kullanıcı", "Ort. Süre"],
            snapshot.top_pages,
            right_aligned_cols={2, 3, 4},
            code_cols={0},
        ),
        _section_heading("9. Şehirler ve Cihaz / Tarayıcı Dağılımı"),
        render_html_table(
            ["Şehir (Ülke)", "Kullanıcı", "Oturum"],
            snapshot.top_cities,
            right_aligned_cols={1, 2},
        ),
        '<div style="height:10px;"></div>',
        render_html_table(
            ["Cihaz · İşletim Sistemi / Tarayıcı", "Kullanıcı", "Oturum"],
            snapshot.top_devices,
            right_aligned_cols={1, 2},
        ),
    ]

    if snapshot.warnings:
        items = "".join(f"<li>{html.escape(w)}</li>" for w in snapshot.warnings)
        sections.append(
            '<div style="margin-top:18px;padding:10px 14px;border:1px solid #fde68a;'
            'background-color:#fffbeb;border-radius:8px;font-size:12px;color:#92400e;">'
            f'<strong>Notlar:</strong><ul style="margin:6px 0 0 18px;padding:0;">{items}</ul></div>'
        )

    body_html = "\n".join(sections)
    return f"""<!DOCTYPE html>
<html lang="tr">
<head>
  <meta charset="UTF-8" />
  <title>Müfit Hoca ile Matematik — Haftalık GA4 Özeti</title>
</head>
<body style="margin:0;padding:0;background-color:#f4f6f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#1e293b;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f4f6f9;padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="680" cellspacing="0" cellpadding="0" style="max-width:680px;width:100%;background-color:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #e2e8f0;">
          <tr>
            <td style="background-color:#0f172a;color:#ffffff;padding:22px 26px;">
              <div style="font-size:11px;letter-spacing:0.8px;text-transform:uppercase;color:#38bdf8;font-weight:700;">Google Analytics 4 · Haftalık Kullanım Raporu</div>
              <h1 style="margin:6px 0 4px 0;font-size:21px;line-height:1.3;color:#ffffff;">Müfit Hoca ile Matematik — Dijital Stüdyo</h1>
              <div style="font-size:13px;color:#cbd5e1;">{html.escape(snapshot.period_label)} · Mülk: {html.escape(snapshot.property_id)}</div>
            </td>
          </tr>
          <tr>
            <td style="padding:18px 26px 26px 26px;">
              {body_html}
            </td>
          </tr>
          <tr>
            <td style="background-color:#f8fafc;border-top:1px solid #e2e8f0;padding:12px 26px;font-size:12px;color:#64748b;">
              GitHub Actions haftalık raporu · Oluşturulma: {html.escape(snapshot.generated_at)} · <a href="https://hizarci84-dot.github.io/mufithocailematematik/" style="color:#0284c7;text-decoration:none;">Siteyi Aç</a>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>"""


def build_report_text(snapshot: AnalyticsSnapshot) -> str:
    """HTML desteklemeyen istemciler icin sade metin ozeti olusturur."""
    cur = snapshot.current
    avg_user_sec = cur.engagement_duration_sec / max(1, cur.active_users)
    lines = [
        f"Müfit Hoca ile Matematik — Haftalık Kullanım Raporu ({snapshot.period_label})",
        f"- Etkin Kullanıcı: {format_int_tr(cur.active_users)} (Yeni: {format_int_tr(cur.new_users)}, Geri gelen: {format_int_tr(cur.returning_users)})",
        f"- Oturumlar: {format_int_tr(cur.sessions)} (Etkileşim oranı: {format_percent_tr(cur.engagement_rate)})",
        f"- Sayfa Görüntüleme: {format_int_tr(cur.screen_page_views)}",
        f"- Kullanıcı Başına Ort. Etkileşim Süresi: {format_duration_tr(avg_user_sec)}",
        f"- Toplam Etkinlik: {format_int_tr(cur.event_count)}",
    ]
    if snapshot.traffic_sources:
        lines.append("\nTrafik Kaynakları:")
        for row in snapshot.traffic_sources:
            lines.append(f"  * {row[0]}: {row[1]} oturum, {row[4]} etkinlik")
    if snapshot.events:
        lines.append("\nEtkinlikler:")
        for row in snapshot.events:
            lines.append(f"  * {row[0]} ({row[1]}): {row[2]}")
    return "\n".join(lines)


def send_gmail_smtp(
    gmail_user: str,
    app_password: str,
    recipient: str,
    subject: str,
    text_body: str,
    html_body: str,
) -> None:
    """Gmail SMTP (SSL 465) uzerinden HTML + duz metin e-postasi gonderir."""
    msg = MIMEMultipart("alternative")
    msg["Subject"] = str(Header(subject, "utf-8"))
    msg["From"] = gmail_user
    msg["To"] = recipient
    msg.attach(MIMEText(text_body, "plain", "utf-8"))
    msg.attach(MIMEText(html_body, "html", "utf-8"))

    clean_password = app_password.replace(" ", "").strip()
    with smtplib.SMTP_SSL("smtp.gmail.com", 465, timeout=30) as server:
        server.login(gmail_user, clean_password)
        server.sendmail(gmail_user, [recipient], msg.as_string())


def build_sample_snapshot(property_id: str, days: int) -> AnalyticsSnapshot:
    """--sample --dry-run testi icin ornek anlik goruntu olusturur."""
    return AnalyticsSnapshot(
        property_id=property_id,
        period_label=f"Son {days} gün (Örnek Test Verisi)",
        generated_at=datetime.now(TR_TZ).strftime("%d.%m.%Y %H:%M TRT"),
        current=OverviewStats(
            active_users=14,
            new_users=11,
            returning_users=3,
            sessions=21,
            engaged_sessions=16,
            engagement_rate=16 / 21,
            screen_page_views=34,
            engagement_duration_sec=14 * 135,
            event_count=98,
        ),
        previous=OverviewStats(
            active_users=3,
            new_users=3,
            returning_users=1,
            sessions=5,
            engaged_sessions=3,
            engagement_rate=0.6,
            screen_page_views=8,
            engagement_duration_sec=384,
            event_count=29,
        ),
        daily_trend=[["29 Kas 2026", "5", "7", "11", "34"]],
        traffic_sources=[["ig / social", "12", "9", "%83,3", "58"], ["(direct) / (none)", "9", "5", "%66,7", "40"]],
        events=[["page_view", "Sayfa görüntüleme", "34", "14"], ["konu_ac", "Konu animasyonu / etkinliği açma", "19", "9"]],
        top_topics=[["mat-10-4-1", "Dik Üçgen ve Trigonometri", "10", "etkinlik", "7", "5"]],
        top_portals=[["Türkçe Geometri & Pergel–Cetvel Stüdyosu", "portal_ac", "4", "3"]],
        top_downloads=[["mat-6-2-1", "kesir_etkinligi.html", "3", "2"]],
        top_filters=[["sinif", "10", "6", "4"]],
        top_shares=[["mat-10-4-1", "whatsapp", "2", "2"]],
        top_pages=[["/mufithocailematematik/", "Müfit Hoca ile Matematik — Dijital Stüdyo", "34", "14", "2 dk. 15 sn."]],
        top_cities=[["Antalya (Türkiye)", "10", "16"], ["İstanbul (Türkiye)", "4", "5"]],
        top_devices=[["mobile · Android / Android Webview", "8", "11"], ["desktop · Windows / Chrome", "6", "10"]],
    )


def parse_args(argv: Sequence[str] | None = None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Haftalık GA4 e-posta raporu gönderici")
    parser.add_argument("--days", type=int, default=int(os.getenv("REPORT_DAYS", "7")), help="Raporlanacak gün sayısı")
    parser.add_argument("--dry-run", action="store_true", help="E-posta göndermeden yalnızca HTML oluştur")
    parser.add_argument("--sample", action="store_true", help="GA4 API yerine örnek veriyle önizleme üret")
    parser.add_argument("--output", type=str, default="", help="Oluşturulan HTML çıktısını yazılacak dosya yolu")
    return parser.parse_args(argv)


def main(argv: Sequence[str] | None = None) -> int:
    args = parse_args(argv)
    if args.days < 1:
        print("::error::--days parametresi en az 1 olmalidir.", file=sys.stderr)
        return 1
    property_id = os.getenv("GA4_PROPERTY_ID", "565699231").strip() or "565699231"
    gmail_user = os.getenv("GMAIL_USER", "hizarci84@gmail.com").strip() or "hizarci84@gmail.com"
    recipient = os.getenv("REPORT_RECIPIENT", gmail_user).strip() or gmail_user

    if args.sample:
        snapshot = build_sample_snapshot(property_id, args.days)
    else:
        sa_raw = os.getenv("GA4_SERVICE_ACCOUNT_JSON", "")
        if not sa_raw and not os.getenv("GOOGLE_APPLICATION_CREDENTIALS"):
            print(
                "::error::GA4_SERVICE_ACCOUNT_JSON secret tanimli degil. "
                "GitHub Repository Settings -> Secrets and variables -> Actions altina ekleyin.",
                file=sys.stderr,
            )
            return 1
        client = _load_ga4_client(sa_raw or None)
        snapshot = fetch_analytics_snapshot(client, property_id, days=args.days)

    html_body = build_report_html(snapshot)
    text_body = build_report_text(snapshot)

    if args.output:
        out_path = Path(args.output)
        out_path.write_text(html_body, encoding="utf-8")
        print(f"HTML raporu yazildi: {out_path}")

    subject = f"Müfit Hoca ile Matematik — Haftalık Kullanım Raporu ({snapshot.period_label})"
    if args.dry_run:
        print(f"[DRY-RUN] Konu: {subject}")
        print(text_body)
        return 0

    app_password = os.getenv("GMAIL_APP_PASSWORD", "").strip()
    if not app_password:
        print(
            "::error::GMAIL_APP_PASSWORD secret tanimli degil. "
            "Google Hesabi Uygulama Sifrelerinden 16 haneli sifre alip GitHub Secrets altina ekleyin.",
            file=sys.stderr,
        )
        return 1

    send_gmail_smtp(
        gmail_user=gmail_user,
        app_password=app_password,
        recipient=recipient,
        subject=subject,
        text_body=text_body,
        html_body=html_body,
    )
    print(f"Haftalik rapor basariyla gonderildi -> {recipient}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
