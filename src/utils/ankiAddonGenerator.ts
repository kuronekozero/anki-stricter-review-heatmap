export interface AddonPackageFile {
  name: string;
  language: 'python' | 'json' | 'markdown';
  content: string;
  description: string;
}

export const ADDON_VERSION = '1.2.0';

export function generateAddonFiles(): AddonPackageFile[] {
  const manifestJson = JSON.stringify(
    {
      package: 'stricter_review_heatmap',
      name: 'Stricter Review Heatmap',
      mod: Math.floor(Date.now() / 1000),
      conflicts: [],
      min_point_version: 50,
      max_point_version: 0,
      human_version: ADDON_VERSION,
    },
    null,
    2
  );

  const configJson = JSON.stringify(
    {
      require_all_cards_finished: false,
      enable_min_cards: true,
      min_cards: 100,
      enable_min_minutes: true,
      min_minutes: 30,
      rule_mode: 'and',
      enable_min_retention: false,
      min_retention_pct: 85,
      enable_new_cards: false,
      require_new_cards: 10,
      excluded_deck_names: [],
      calendar_view: 'continuous',
      show_in_deck_overview: true,
      color_palette: 'emerald',
      custom_colors: {
        level1: '#bbf7d0',
        level2: '#34d399',
        level3: '#059669',
        level4: '#064e3b',
        missed: '#d0d0d0',
      },
      color_grade_mode: 'auto',
      color_grade_peak: 650,
      grade_metric: 'cards',
      missed_day_style: 'muted',
      show_today_quota_inline: true,
    },
    null,
    2
  );

  const configMd = `# Stricter Review Heatmap (${ADDON_VERSION})

Strict daily goals for your Anki streak (finish all remaining cards today, minimum cards, study minutes, accuracy, and new cards).
Day rollover automatically follows your Anki **Preferences -> Review -> Next day starts at** setting.
Supports deck exclusion, deck overview heatmap, continuous or 9-month blocks view, smooth transitions, custom color themes (Emerald default), and Restore Defaults.
Click the Settings icon on the top-right of the heatmap or open **Tools -> Stricter Review Heatmap Settings...**.
Source code (MIT License): https://github.com/kuronekozero/anki-stricter-review-heatmap
`;

  const streakEnginePy = `from __future__ import annotations

import datetime as dt
import json
import os
from typing import Any, Dict, List, Optional, Tuple


ADDON_DIR = os.path.dirname(os.path.abspath(__file__))
USER_FILES_DIR = os.path.join(ADDON_DIR, "user_files")
COMPLETION_STATE_PATH = os.path.join(USER_FILES_DIR, "daily_completion_state.json")


BUILTIN_THEMES: Dict[str, Dict[str, str]] = {
    "flame": {
        "level1": "#fde68a",
        "level2": "#f97316",
        "level3": "#dc2626",
        "level4": "#7f1d1d",
        "missed": "#d0d0d0",
    },
    "ember": {
        "level1": "#fef08a",
        "level2": "#f59e0b",
        "level3": "#d97706",
        "level4": "#78350f",
        "missed": "#d0d0d0",
    },
    "emerald": {
        "level1": "#bbf7d0",
        "level2": "#34d399",
        "level3": "#059669",
        "level4": "#064e3b",
        "missed": "#d0d0d0",
    },
    "cobalt": {
        "level1": "#bfdbfe",
        "level2": "#60a5fa",
        "level3": "#2563eb",
        "level4": "#1e3a8a",
        "missed": "#d0d0d0",
    },
    "violet": {
        "level1": "#ddd6fe",
        "level2": "#a78bfa",
        "level3": "#7c3aed",
        "level4": "#4c1d95",
        "missed": "#d0d0d0",
    },
    "ink": {
        "level1": "#cbd5e1",
        "level2": "#64748b",
        "level3": "#334155",
        "level4": "#0f172a",
        "missed": "#d0d0d0",
    },
}


LEGACY_PALE_MISSED = {
    "#f1f5f9",
    "#e2e8f0",
    "#e5e7eb",
    "#f3f4f6",
    "#d1d5db",
    "#c6c6c6",
    "#eaeaea",
}


def resolve_theme_colors(cfg: Dict[str, Any]) -> Dict[str, str]:
    palette = str(cfg.get("color_palette", "emerald"))
    if palette == "custom" and isinstance(cfg.get("custom_colors"), dict):
        base = dict(BUILTIN_THEMES["emerald"])
        for k in ("level1", "level2", "level3", "level4", "missed"):
            if cfg["custom_colors"].get(k):
                val = str(cfg["custom_colors"][k])
                if k == "missed" and val.lower() in LEGACY_PALE_MISSED:
                    val = "#d0d0d0"
                base[k] = val
        return base
    return BUILTIN_THEMES.get(palette, BUILTIN_THEMES["emerald"])


def evaluate_day(
    cards: int,
    minutes: float,
    retention_pct: float,
    new_cards: int,
    config: Dict[str, Any],
    all_cards_finished: Optional[bool] = None,
    remaining_due: Optional[int] = None,
) -> Tuple[bool, List[str]]:
    req_all_finished = bool(config.get("require_all_cards_finished", False))

    use_cards = bool(config.get("enable_min_cards", True))
    min_cards = int(config.get("min_cards", 100) or 0) if use_cards else 0

    use_mins = bool(config.get("enable_min_minutes", True))
    min_minutes = float(config.get("min_minutes", 30) or 0) if use_mins else 0

    rule_mode = str(config.get("rule_mode", "and")).lower()

    use_ret = bool(config.get("enable_min_retention", False))
    min_retention = float(config.get("min_retention_pct", 0) or 0) if use_ret else 0

    use_new = bool(config.get("enable_new_cards", False))
    req_new = int(config.get("require_new_cards", 0) or 0) if use_new else 0

    has_cards = min_cards > 0
    has_mins = min_minutes > 0

    cards_ok = (not has_cards) or (cards >= min_cards)
    mins_ok = (not has_mins) or (minutes >= min_minutes)

    if has_cards and has_mins:
        core_ok = (cards_ok and mins_ok) if rule_mode == "and" else (cards_ok or mins_ok)
    elif has_cards:
        core_ok = cards_ok
    elif has_mins:
        core_ok = mins_ok
    else:
        core_ok = cards > 0 or minutes > 0

    retention_ok = (min_retention <= 0) or (cards > 0 and retention_pct >= min_retention)
    new_ok = (req_new <= 0) or (new_cards >= req_new)

    if not req_all_finished:
        all_done_ok = True
    elif all_cards_finished is None:
        all_done_ok = True
    else:
        all_done_ok = bool(all_cards_finished) and (cards > 0 or minutes > 0)

    reasons: List[str] = []
    if cards > 0 or minutes > 0:
        if has_cards and not cards_ok and (rule_mode == "and" or not mins_ok):
            reasons.append(f"{cards}/{min_cards} cards")
        if has_mins and not mins_ok and (rule_mode == "and" or not cards_ok):
            reasons.append(f"{minutes:.0f}/{min_minutes:.0f}m")
        if not retention_ok:
            reasons.append(f"{retention_pct:.0f}%/{min_retention:.0f}% acc")
        if not new_ok:
            reasons.append(f"{new_cards}/{req_new} new")
        if req_all_finished and not all_done_ok:
            if remaining_due is not None and remaining_due > 0:
                reasons.append(f"{remaining_due} due left")
            else:
                reasons.append("unfinished cards")

    return (core_ok and retention_ok and new_ok and all_done_ok), reasons


def compute_intensity(value: float, reference_peak: float) -> int:
    if value <= 0:
        return 0
    peak = max(1.0, reference_peak)
    ratio = value / peak
    if ratio < 0.35:
        return 1
    if ratio < 0.65:
        return 2
    if ratio < 0.95:
        return 3
    return 4


def compute_strict_summary(
    daily_rows: List[Dict[str, Any]],
    today_iso: str,
    config: Dict[str, Any],
    remaining_due_today: Optional[int] = None,
    completion_map: Optional[Dict[str, bool]] = None,
) -> Dict[str, Any]:
    grade_mode = str(config.get("color_grade_mode", "auto"))
    grade_metric = str(config.get("grade_metric", "cards"))
    fixed_peak = float(config.get("color_grade_peak", 650) or 650)

    active_vals = [
        float(r["minutes"] if grade_metric == "minutes" else r["cards"])
        for r in daily_rows
        if r["date"] <= today_iso and (r["cards"] > 0 or r["minutes"] > 0)
    ]
    if grade_mode == "auto" and active_vals:
        avg_val = sum(active_vals) / len(active_vals)
        ref_peak = max(avg_val * 1.7, 30.0 if grade_metric == "minutes" else 100.0)
    else:
        ref_peak = fixed_peak

    evaluated: List[Dict[str, Any]] = []
    comp_lookup = completion_map or {}

    for row in sorted(daily_rows, key=lambda r: r["date"]):
        date_str = row["date"]
        cards = int(row.get("cards", 0))
        minutes = float(row.get("minutes", 0.0))
        retention = float(row.get("retention_pct", 100.0))
        new_cards = int(row.get("new_cards", 0))

        if date_str > today_iso:
            evaluated.append({
                **row,
                "status": "future",
                "level": 0,
                "reasons": [],
            })
            continue

        if date_str == today_iso and remaining_due_today is not None:
            all_finished_flag: Optional[bool] = (remaining_due_today == 0)
            day_remaining_due: Optional[int] = remaining_due_today
        elif date_str in comp_lookup:
            all_finished_flag = bool(comp_lookup[date_str])
            day_remaining_due = None
        else:
            all_finished_flag = None
            day_remaining_due = None

        passed, reasons = evaluate_day(
            cards,
            minutes,
            retention,
            new_cards,
            config,
            all_cards_finished=all_finished_flag,
            remaining_due=day_remaining_due,
        )
        if passed:
            status = "qualified"
        else:
            status = "failed" if (cards > 0 or minutes > 0) else "rest"

        metric_val = minutes if grade_metric == "minutes" else float(cards)
        evaluated.append({
            **row,
            "status": status,
            "level": compute_intensity(metric_val, ref_peak),
            "reasons": reasons,
        })

    longest = 0
    temp = 0
    qualified_count = 0
    failed_count = 0
    past_count = 0

    for item in evaluated:
        if item["status"] == "future":
            continue
        past_count += 1
        if item["status"] == "qualified":
            qualified_count += 1
        elif item["status"] == "failed":
            failed_count += 1

        if item["status"] == "qualified":
            temp += 1
            if temp > longest:
                longest = temp
        elif item["date"] < today_iso:
            temp = 0

    current = 0
    for item in reversed(evaluated):
        if item["status"] == "future":
            continue
        if item["date"] == today_iso and item["status"] != "qualified":
            continue
        if item["status"] == "qualified":
            current += 1
        else:
            break

    today_row = next((d for d in evaluated if d["date"] == today_iso), {
        "date": today_iso,
        "cards": 0,
        "minutes": 0.0,
        "retention_pct": 0.0,
        "new_cards": 0,
        "status": "rest",
        "level": 0,
        "reasons": [],
    })

    qualified_pct = round((qualified_count / past_count) * 100) if past_count > 0 else 0

    return {
        "days": evaluated,
        "current_streak": current,
        "longest_streak": longest,
        "qualified_days": qualified_count,
        "failed_days": failed_count,
        "qualified_pct": qualified_pct,
        "today": today_row,
    }


def _is_excluded_name(deck_name: str, excluded_names: List[str]) -> bool:
    return any(deck_name == ex or deck_name.startswith(ex + "::") for ex in excluded_names)


def _matching_deck_ids(col: Any, names: List[str]) -> List[int]:
    ids: List[int] = []
    for did_obj in col.decks.all_names_and_ids():
        dname = str(did_obj.name)
        if _is_excluded_name(dname, names):
            ids.append(int(did_obj.id))
    return ids


def _node_due_total(node: Any) -> int:
    return (
        int(getattr(node, "new_count", 0) or 0)
        + int(getattr(node, "learn_count", 0) or 0)
        + int(getattr(node, "review_count", 0) or 0)
    )


def _has_excluded_descendant(
    node: Any,
    excluded_names: List[str],
    id_to_name: Dict[int, str],
) -> bool:
    for child in (getattr(node, "children", None) or ()):
        cdid = int(getattr(child, "deck_id", 0) or 0)
        cname = id_to_name.get(cdid, "")
        if (cname and _is_excluded_name(cname, excluded_names)) or _has_excluded_descendant(
            child, excluded_names, id_to_name
        ):
            return True
    return False


def _subtree_due_excluding(
    node: Any,
    excluded_names: List[str],
    id_to_name: Dict[int, str],
) -> int:
    did = int(getattr(node, "deck_id", 0) or 0)
    dname = id_to_name.get(did, "")
    if dname and _is_excluded_name(dname, excluded_names):
        return 0

    total = _node_due_total(node)
    children = list(getattr(node, "children", None) or ())
    if not children or not _has_excluded_descendant(node, excluded_names, id_to_name):
        return total

    raw_children_sum = sum(_node_due_total(c) for c in children)
    direct_cards = max(0, total - raw_children_sum)
    included_children_sum = sum(
        _subtree_due_excluding(c, excluded_names, id_to_name) for c in children
    )
    return direct_cards + included_children_sum


def _find_node_by_name(
    node: Any,
    target_deck_name: str,
    id_to_name: Dict[int, str],
) -> Any:
    did = int(getattr(node, "deck_id", 0) or 0)
    if did and id_to_name.get(did, "") == target_deck_name:
        return node
    for child in (getattr(node, "children", None) or ()):
        found = _find_node_by_name(child, target_deck_name, id_to_name)
        if found is not None:
            return found
    return None


def get_remaining_due_today(
    col: Any,
    config: Dict[str, Any],
    target_deck_name: Optional[str] = None,
) -> Optional[int]:
    try:
        tree = col.sched.deck_due_tree()
        if tree is None:
            return None
        id_to_name = {
            int(d.id): str(d.name) for d in col.decks.all_names_and_ids()
        }
        if target_deck_name:
            target_node = _find_node_by_name(tree, target_deck_name, id_to_name)
            return _node_due_total(target_node) if target_node is not None else 0

        excluded_names = [
            str(n) for n in (config.get("excluded_deck_names") or []) if n
        ]
        if not excluded_names:
            return _node_due_total(tree)
        return _subtree_due_excluding(tree, excluded_names, id_to_name)
    except Exception:
        return None


def _completion_scope_key(
    config: Dict[str, Any],
    target_deck_name: Optional[str] = None,
) -> str:
    if target_deck_name:
        return f"deck::{target_deck_name}"
    excluded_names = sorted(
        {str(n) for n in (config.get("excluded_deck_names") or []) if n}
    )
    return "main::" + "|".join(excluded_names)


def update_completion_state(
    scope_key: str,
    today_iso: str,
    remaining_due: Optional[int],
    studied_cards_today: int,
) -> Dict[str, bool]:
    payload: Dict[str, Any] = {}
    try:
        if os.path.exists(COMPLETION_STATE_PATH):
            with open(COMPLETION_STATE_PATH, "r", encoding="utf-8") as fh:
                loaded = json.load(fh)
                if isinstance(loaded, dict):
                    payload = loaded
    except Exception:
        payload = {}

    scopes = payload.setdefault("scopes", {})
    if not isinstance(scopes, dict):
        scopes = {}
        payload["scopes"] = scopes

    scope_data = scopes.setdefault(scope_key, {})
    if not isinstance(scope_data, dict):
        scope_data = {}
        scopes[scope_key] = scope_data

    days_map = scope_data.setdefault("days", {})
    if not isinstance(days_map, dict):
        days_map = {}
        scope_data["days"] = days_map

    if remaining_due is not None:
        days_map[today_iso] = bool(remaining_due == 0 and studied_cards_today > 0)
        try:
            os.makedirs(USER_FILES_DIR, exist_ok=True)
            with open(COMPLETION_STATE_PATH, "w", encoding="utf-8") as fh:
                json.dump(payload, fh, ensure_ascii=False)
        except Exception:
            pass

    return {str(k): bool(v) for k, v in days_map.items()}


def get_anki_rollover_hour(col: Any) -> int:
    if col is not None:
        try:
            if hasattr(col, "get_preferences"):
                prefs = col.get_preferences()
                sched = getattr(prefs, "scheduling", None)
                roll = getattr(sched, "rollover", None)
                if roll is not None and not isinstance(roll, bool):
                    return int(roll) % 24
        except Exception:
            pass

        try:
            if hasattr(col, "get_config"):
                roll = col.get_config("rollover")
                if roll is not None and not isinstance(roll, bool):
                    return int(roll) % 24
        except Exception:
            pass

        try:
            conf = getattr(col, "conf", None)
            if isinstance(conf, dict) and "rollover" in conf:
                roll = conf.get("rollover")
                if roll is not None and not isinstance(roll, bool):
                    return int(roll) % 24
        except Exception:
            pass

        try:
            sched = getattr(col, "sched", None)
            day_cutoff = getattr(sched, "day_cutoff", None)
            if day_cutoff is not None and not isinstance(day_cutoff, bool):
                return dt.datetime.fromtimestamp(int(day_cutoff)).hour % 24
        except Exception:
            pass

    return 4


def query_anki_revlog(
    col: Any,
    config: Dict[str, Any],
    target_deck_name: Optional[str] = None,
) -> Tuple[List[Dict[str, Any]], str, Optional[int], Dict[str, bool]]:
    rollover = get_anki_rollover_hour(col)
    today_dt = dt.datetime.now() - dt.timedelta(hours=rollover)
    today_iso = today_dt.strftime("%Y-%m-%d")
    current_year = today_dt.year

    deck_filter_sql = ""
    if target_deck_name:
        target_ids = _matching_deck_ids(col, [target_deck_name])
        if target_ids:
            joined = ",".join(str(d) for d in target_ids)
            deck_filter_sql = f" WHERE c.did IN ({joined})"
        else:
            deck_filter_sql = " WHERE 1 = 0"
    else:
        excluded_names: List[str] = [
            str(n) for n in (config.get("excluded_deck_names") or []) if n
        ]
        if excluded_names:
            excluded_ids = _matching_deck_ids(col, excluded_names)
            if excluded_ids:
                joined = ",".join(str(d) for d in excluded_ids)
                deck_filter_sql = f" WHERE (c.did IS NULL OR c.did NOT IN ({joined}))"

    sql = f"""
        SELECT
            date(r.id / 1000, 'unixepoch', 'localtime', '-{rollover} hours') AS study_day,
            COUNT(*) AS cards,
            ROUND(SUM(r.time) / 60000.0, 2) AS minutes,
            ROUND(100.0 * SUM(CASE WHEN r.ease > 1 THEN 1 ELSE 0 END) / COUNT(*), 1) AS retention_pct,
            SUM(CASE WHEN r.type = 0 THEN 1 ELSE 0 END) AS new_cards
        FROM revlog r
        LEFT JOIN cards c ON c.id = r.cid
        {deck_filter_sql}
        GROUP BY study_day
        ORDER BY study_day ASC
    """

    rows = col.db.all(sql)
    by_date: Dict[str, Dict[str, Any]] = {
        str(r[0]): {
            "date": str(r[0]),
            "cards": int(r[1] or 0),
            "minutes": float(r[2] or 0.0),
            "retention_pct": float(r[3] or 0.0),
            "new_cards": int(r[4] or 0),
        }
        for r in rows
        if r[0]
    }

    first_year = current_year
    if by_date:
        earliest = min(by_date.keys())
        try:
            first_year = min(current_year, int(earliest[:4]))
        except ValueError:
            first_year = current_year

    # Fill full calendar years from Jan 1 of first_year through Dec 31 of current_year
    dense: List[Dict[str, Any]] = []
    cursor = dt.date(first_year, 1, 1)
    end_date = dt.date(current_year, 12, 31)
    while cursor <= end_date:
        iso = cursor.isoformat()
        dense.append(
            by_date.get(
                iso,
                {
                    "date": iso,
                    "cards": 0,
                    "minutes": 0.0,
                    "retention_pct": 0.0,
                    "new_cards": 0,
                },
            )
        )
        cursor += dt.timedelta(days=1)

    remaining_due = get_remaining_due_today(col, config, target_deck_name=target_deck_name)
    today_cards = int(by_date.get(today_iso, {}).get("cards", 0) or 0)
    scope_key = _completion_scope_key(config, target_deck_name=target_deck_name)
    completion_map = update_completion_state(scope_key, today_iso, remaining_due, today_cards)

    return dense, today_iso, remaining_due, completion_map
`;

  const settingsDialogPy = `from __future__ import annotations

from typing import Dict, List

from aqt import mw
from aqt.qt import (
    QCheckBox,
    QColor,
    QColorDialog,
    QComboBox,
    QDialog,
    QDialogButtonBox,
    QFormLayout,
    QGroupBox,
    QHBoxLayout,
    QLabel,
    QLineEdit,
    QListWidget,
    QPushButton,
    QSpinBox,
    QTabWidget,
    QVBoxLayout,
    QWidget,
)

from .streak_engine import BUILTIN_THEMES, resolve_theme_colors


DEFAULT_DIALOG_CFG: Dict[str, object] = {
    "require_all_cards_finished": False,
    "enable_min_cards": True,
    "min_cards": 100,
    "enable_min_minutes": True,
    "min_minutes": 30,
    "rule_mode": "and",
    "enable_min_retention": False,
    "min_retention_pct": 85,
    "enable_new_cards": False,
    "require_new_cards": 10,
    "excluded_deck_names": [],
    "calendar_view": "continuous",
    "show_in_deck_overview": True,
    "color_palette": "emerald",
    "custom_colors": dict(BUILTIN_THEMES["emerald"]),
    "color_grade_mode": "auto",
    "color_grade_peak": 650,
    "grade_metric": "cards",
    "missed_day_style": "muted",
    "show_today_quota_inline": True,
}


class ChooseDeckDialog(QDialog):
    def __init__(self, deck_names: List[str], parent=None) -> None:
        super().__init__(parent)
        self.setWindowTitle("Choose Deck")
        self.setMinimumWidth(360)
        self._all_names = sorted(deck_names, key=lambda s: s.lower())
        self.selected_deck: str | None = None

        layout = QVBoxLayout(self)

        filter_row = QHBoxLayout()
        filter_row.addWidget(QLabel("Filter:"))
        self.filter_input = QLineEdit()
        self.filter_input.textChanged.connect(self._populate)
        filter_row.addWidget(self.filter_input)
        layout.addLayout(filter_row)

        self.list_widget = QListWidget()
        self.list_widget.itemDoubleClicked.connect(self._accept_selected)
        layout.addWidget(self.list_widget)

        btn_row = QDialogButtonBox(
            QDialogButtonBox.StandardButton.Ok | QDialogButtonBox.StandardButton.Cancel
        )
        ok_btn = btn_row.button(QDialogButtonBox.StandardButton.Ok)
        if ok_btn is not None:
            ok_btn.setText("Choose")
        btn_row.accepted.connect(self._accept_selected)
        btn_row.rejected.connect(self.reject)
        layout.addWidget(btn_row)

        self._populate("")

    def _populate(self, query: str) -> None:
        q = query.strip().lower()
        self.list_widget.clear()
        for name in self._all_names:
            if not q or q in name.lower():
                self.list_widget.addItem(name)
        if self.list_widget.count() > 0:
            self.list_widget.setCurrentRow(0)

    def _accept_selected(self) -> None:
        item = self.list_widget.currentItem()
        if item is not None:
            self.selected_deck = item.text()
        self.accept()


class StricterReviewHeatmapSettingsDialog(QDialog):
    def __init__(self, parent=None) -> None:
        super().__init__(parent)
        self.setWindowTitle("Stricter Review Heatmap Settings")
        self.setMinimumWidth(470)

        cfg = mw.addonManager.getConfig(__name__.split(".")[0]) or {}
        self.custom_colors: Dict[str, str] = dict(resolve_theme_colors(cfg))

        root = QVBoxLayout(self)
        tabs = QTabWidget()
        root.addWidget(tabs)

        # --- Tab 1: Streak Rules & Excluded Decks ---
        rules_tab = QWidget()
        rules_outer = QVBoxLayout(rules_tab)
        rules_form = QFormLayout()

        self.require_all_finished = QCheckBox("Count day only after every single card is finished")
        rules_form.addRow(QLabel("Full completion:"), self.require_all_finished)

        self.enable_cards = QCheckBox("Require minimum cards per day")
        self.min_cards = QSpinBox()
        self.min_cards.setRange(1, 5000)
        self.min_cards.setSuffix(" cards")
        rules_form.addRow(self.enable_cards, self.min_cards)

        self.enable_minutes = QCheckBox("Require minimum study time per day")
        self.min_minutes = QSpinBox()
        self.min_minutes.setRange(1, 600)
        self.min_minutes.setSuffix(" min")
        rules_form.addRow(self.enable_minutes, self.min_minutes)

        self.rule_mode = QComboBox()
        self.rule_mode.addItem("Meet ALL enabled goals (Strict AND)", "and")
        self.rule_mode.addItem("Meet ANY enabled goal (Flexible OR)", "or")
        rules_form.addRow("When both are enabled:", self.rule_mode)

        self.enable_retention = QCheckBox("Require minimum daily accuracy")
        self.min_retention = QSpinBox()
        self.min_retention.setRange(50, 100)
        self.min_retention.setSuffix(" %")
        rules_form.addRow(self.enable_retention, self.min_retention)

        self.enable_new = QCheckBox("Require minimum new cards")
        self.req_new = QSpinBox()
        self.req_new.setRange(1, 200)
        self.req_new.setSuffix(" new")
        rules_form.addRow(self.enable_new, self.req_new)

        rules_outer.addLayout(rules_form)

        # Exclude decks from main heatmap (matching Review Heatmap)
        exclude_group = QGroupBox("Exclude decks from main heatmap:")
        exclude_row = QHBoxLayout(exclude_group)
        self.excluded_list = QListWidget()
        self.excluded_list.setMaximumHeight(110)
        exclude_row.addWidget(self.excluded_list, 1)

        ex_btns = QVBoxLayout()
        btn_css = (
            "QPushButton { padding: 0px; min-width: 0px; min-height: 0px; "
            "font-size: 15px; font-weight: 700; text-align: center; }"
        )
        add_btn = QPushButton("+")
        add_btn.setFixedSize(30, 26)
        add_btn.setStyleSheet(btn_css)
        add_btn.setToolTip("Exclude deck")
        add_btn.clicked.connect(self._add_excluded_deck)
        rem_btn = QPushButton("-")
        rem_btn.setFixedSize(30, 26)
        rem_btn.setStyleSheet(btn_css)
        rem_btn.setToolTip("Remove selected deck")
        rem_btn.clicked.connect(self._remove_excluded_deck)
        ex_btns.addWidget(add_btn)
        ex_btns.addWidget(rem_btn)
        ex_btns.addStretch(1)
        exclude_row.addLayout(ex_btns)
        rules_outer.addWidget(exclude_group)

        tabs.addTab(rules_tab, "Streak Rules")

        # --- Tab 2: Colors & Grade ---
        color_tab = QWidget()
        color_form = QFormLayout(color_tab)

        self.theme_combo = QComboBox()
        for key in ("flame", "ember", "emerald", "cobalt", "violet", "ink", "custom"):
            label = "Custom Theme" if key == "custom" else key.capitalize()
            self.theme_combo.addItem(label, key)
        self.theme_combo.currentIndexChanged.connect(self._on_theme_changed)
        color_form.addRow("Color theme:", self.theme_combo)

        self.color_buttons: Dict[str, QPushButton] = {}
        swatch_row = QHBoxLayout()
        for slot, label in (
            ("level1", "L1"),
            ("level2", "L2"),
            ("level3", "L3"),
            ("level4", "Peak"),
            ("missed", "Missed"),
        ):
            btn = QPushButton(label)
            btn.setFixedWidth(56)
            btn.clicked.connect(lambda _, s=slot: self._pick_color(s))
            self.color_buttons[slot] = btn
            swatch_row.addWidget(btn)
        color_form.addRow("Custom palette colors:", swatch_row)

        self.grade_mode = QComboBox()
        self.grade_mode.addItem("Auto-balanced (around your daily average)", "auto")
        self.grade_mode.addItem("Fixed peak threshold", "fixed")
        color_form.addRow("Color intensity grade:", self.grade_mode)

        self.grade_peak = QSpinBox()
        self.grade_peak.setRange(20, 5000)
        color_form.addRow("Fixed peak value (cards/min):", self.grade_peak)

        self.grade_metric = QComboBox()
        self.grade_metric.addItem("Cards studied", "cards")
        self.grade_metric.addItem("Study minutes", "minutes")
        color_form.addRow("Color gradient based on:", self.grade_metric)

        self.missed_style = QComboBox()
        self.missed_style.addItem("Clean flat gray", "muted")
        self.missed_style.addItem("Soft muted tint", "tint")
        self.missed_style.addItem("Center dot marker", "dot")
        color_form.addRow("Missed-goal day style:", self.missed_style)

        tabs.addTab(color_tab, "Colors && Grade")

        # --- Tab 3: Display ---
        display_tab = QWidget()
        display_form = QFormLayout(display_tab)

        self.monthly_blocks = QCheckBox("Show heatmap as monthly blocks")
        display_form.addRow(QLabel("Calendar view:"), self.monthly_blocks)

        self.show_in_deck_overview = QCheckBox("Show heatmap in deck overview (tracks selected deck)")
        display_form.addRow(QLabel("Deck view:"), self.show_in_deck_overview)

        self.show_today_inline = QCheckBox("Show compact today-goal indicator")
        display_form.addRow(QLabel("Today status:"), self.show_today_inline)

        tabs.addTab(display_tab, "Display")

        about_group = QGroupBox("About")
        about_layout = QVBoxLayout(about_group)

        version_row = QHBoxLayout()
        version_row.addWidget(QLabel("Stricter Review Heatmap"))
        version_row.addStretch(1)
        version_lbl = QLabel("v${ADDON_VERSION}")
        version_lbl.setStyleSheet("font-weight: 600;")
        version_row.addWidget(version_lbl)
        about_layout.addLayout(version_row)

        meta_row = QHBoxLayout()
        meta_row.addWidget(QLabel("License: MIT"))
        meta_row.addStretch(1)
        github_link = QLabel(
            '<a href="https://github.com/kuronekozero/anki-stricter-review-heatmap">'
            'GitHub Source Code</a>'
        )
        github_link.setToolTip("https://github.com/kuronekozero/anki-stricter-review-heatmap")
        github_link.setOpenExternalLinks(True)
        meta_row.addWidget(github_link)
        about_layout.addLayout(meta_row)

        root.addWidget(about_group)

        buttons = QDialogButtonBox(
            QDialogButtonBox.StandardButton.RestoreDefaults
            | QDialogButtonBox.StandardButton.Ok
            | QDialogButtonBox.StandardButton.Cancel
        )
        restore_btn = buttons.button(QDialogButtonBox.StandardButton.RestoreDefaults)
        if restore_btn is not None:
            restore_btn.clicked.connect(self._restore_defaults)
        buttons.accepted.connect(self.accept)
        buttons.rejected.connect(self.reject)
        root.addWidget(buttons)

        self._load_config(cfg)

    def _load_config(self, cfg: Dict[str, object]) -> None:
        self.require_all_finished.setChecked(bool(cfg.get("require_all_cards_finished", False)))
        self.enable_cards.setChecked(bool(cfg.get("enable_min_cards", True)))
        self.min_cards.setValue(int(cfg.get("min_cards", 100) or 100))
        self.enable_minutes.setChecked(bool(cfg.get("enable_min_minutes", True)))
        self.min_minutes.setValue(int(cfg.get("min_minutes", 30) or 30))
        self.rule_mode.setCurrentIndex(1 if str(cfg.get("rule_mode", "and")) == "or" else 0)
        self.enable_retention.setChecked(bool(cfg.get("enable_min_retention", False)))
        self.min_retention.setValue(int(cfg.get("min_retention_pct", 85) or 85))
        self.enable_new.setChecked(bool(cfg.get("enable_new_cards", False)))
        self.req_new.setValue(int(cfg.get("require_new_cards", 10) or 10))

        self.excluded_list.clear()
        for name in (cfg.get("excluded_deck_names") or []):
            self.excluded_list.addItem(str(name))

        cur_pal = str(cfg.get("color_palette", "emerald"))
        self.custom_colors = dict(resolve_theme_colors(cfg))
        pal_idx = self.theme_combo.findData(cur_pal)
        if pal_idx >= 0:
            self.theme_combo.setCurrentIndex(pal_idx)
        self._refresh_swatches()

        self.grade_mode.setCurrentIndex(
            1 if str(cfg.get("color_grade_mode", "auto")) == "fixed" else 0
        )
        self.grade_peak.setValue(int(cfg.get("color_grade_peak", 650) or 650))
        self.grade_metric.setCurrentIndex(
            1 if str(cfg.get("grade_metric", "cards")) == "minutes" else 0
        )
        ms_idx = self.missed_style.findData(str(cfg.get("missed_day_style", "muted")))
        if ms_idx >= 0:
            self.missed_style.setCurrentIndex(ms_idx)

        self.monthly_blocks.setChecked(str(cfg.get("calendar_view", "continuous")) == "months")
        self.show_in_deck_overview.setChecked(bool(cfg.get("show_in_deck_overview", True)))
        self.show_today_inline.setChecked(bool(cfg.get("show_today_quota_inline", True)))

    def _restore_defaults(self) -> None:
        self._load_config(DEFAULT_DIALOG_CFG)

    def _add_excluded_deck(self) -> None:
        deck_names: List[str] = []
        if mw.col:
            deck_names = [str(d.name) for d in mw.col.decks.all_names_and_ids()]
        chooser = ChooseDeckDialog(deck_names, self)
        if chooser.exec() and chooser.selected_deck:
            existing = {
                self.excluded_list.item(i).text() for i in range(self.excluded_list.count())
            }
            if chooser.selected_deck not in existing:
                self.excluded_list.addItem(chooser.selected_deck)

    def _remove_excluded_deck(self) -> None:
        row = self.excluded_list.currentRow()
        if row >= 0:
            self.excluded_list.takeItem(row)
        elif self.excluded_list.count() > 0:
            self.excluded_list.takeItem(self.excluded_list.count() - 1)

    def _on_theme_changed(self) -> None:
        key = str(self.theme_combo.currentData())
        if key in BUILTIN_THEMES:
            self.custom_colors = dict(BUILTIN_THEMES[key])
            self._refresh_swatches()

    def _pick_color(self, slot: str) -> None:
        initial = QColor(self.custom_colors.get(slot, "#dc2626"))
        picked = QColorDialog.getColor(initial, self, f"Pick color for {slot}")
        if picked.isValid():
            self.custom_colors[slot] = picked.name()
            custom_idx = self.theme_combo.findData("custom")
            if custom_idx >= 0:
                self.theme_combo.setCurrentIndex(custom_idx)
            self._refresh_swatches()

    def _refresh_swatches(self) -> None:
        for slot, btn in self.color_buttons.items():
            hex_c = self.custom_colors.get(slot, "#cccccc")
            btn.setStyleSheet(
                f"background-color: {hex_c}; color: #111827; border: 1px solid #9ca3af; border-radius: 4px; padding: 3px;"
            )

    def updated_config(self, base_cfg: dict) -> dict:
        excluded = [
            self.excluded_list.item(i).text() for i in range(self.excluded_list.count())
        ]
        out = {
            **base_cfg,
            "require_all_cards_finished": self.require_all_finished.isChecked(),
            "enable_min_cards": self.enable_cards.isChecked(),
            "min_cards": self.min_cards.value(),
            "enable_min_minutes": self.enable_minutes.isChecked(),
            "min_minutes": self.min_minutes.value(),
            "rule_mode": self.rule_mode.currentData(),
            "enable_min_retention": self.enable_retention.isChecked(),
            "min_retention_pct": self.min_retention.value(),
            "enable_new_cards": self.enable_new.isChecked(),
            "require_new_cards": self.req_new.value(),
            "excluded_deck_names": excluded,
            "calendar_view": "months" if self.monthly_blocks.isChecked() else "continuous",
            "show_in_deck_overview": self.show_in_deck_overview.isChecked(),
            "color_palette": self.theme_combo.currentData(),
            "custom_colors": dict(self.custom_colors),
            "color_grade_mode": self.grade_mode.currentData(),
            "color_grade_peak": self.grade_peak.value(),
            "grade_metric": self.grade_metric.currentData(),
            "missed_day_style": self.missed_style.currentData(),
            "show_today_quota_inline": self.show_today_inline.isChecked(),
        }
        out.pop("rollover_hour", None)
        return out
`;

  const initPy = `from __future__ import annotations

import json
from typing import Any, Dict, Optional

from aqt import gui_hooks, mw
from aqt.qt import QAction

from .settings_dialog import StricterReviewHeatmapSettingsDialog
from .streak_engine import compute_strict_summary, query_anki_revlog, resolve_theme_colors


def _get_config() -> Dict[str, Any]:
    return mw.addonManager.getConfig(__name__) or {}


def _render_widget_html(
    summary: Dict[str, Any],
    cfg: Dict[str, Any],
    remaining_due_today: Optional[int] = None,
) -> str:
    colors = resolve_theme_colors(cfg)
    days = summary["days"]
    today = summary["today"]
    today_iso = today["date"]
    current_year = int(today_iso[:4])
    missed_style = str(cfg.get("missed_day_style", "muted"))
    if missed_style == "outline":
        missed_style = "muted"
    calendar_view = str(cfg.get("calendar_view", "continuous"))
    show_inline = bool(cfg.get("show_today_quota_inline", True))
    req_all_finished = bool(cfg.get("require_all_cards_finished", False))

    use_cards = bool(cfg.get("enable_min_cards", True))
    min_cards = int(cfg.get("min_cards", 100) or 0) if use_cards else 0
    use_mins = bool(cfg.get("enable_min_minutes", True))
    min_mins = int(cfg.get("min_minutes", 30) or 0) if use_mins else 0

    payload = json.dumps(
        {
            "days": days,
            "todayIso": today_iso,
            "currentYear": current_year,
            "colors": colors,
            "missedStyle": missed_style,
            "calendarView": calendar_view,
            "minCards": min_cards,
            "minMinutes": min_mins,
            "stats": {
                "qualifiedPct": summary["qualified_pct"],
                "longestStreak": summary["longest_streak"],
                "currentStreak": summary["current_streak"],
            },
        },
        ensure_ascii=False,
    )

    today_ok = today["status"] == "qualified"
    today_badge = ""
    if show_inline:
        badge_color = "#15803d" if today_ok else "#b91c1c"
        if today_ok:
            badge_text = f"Today: {today['cards']} cards / {today['minutes']:.0f}m (Goal met)"
        else:
            parts = []
            if use_cards and min_cards > 0:
                parts.append(f"{today['cards']}/{min_cards} cards")
            else:
                parts.append(f"{today['cards']} cards")
            if use_mins and min_mins > 0:
                parts.append(f"{today['minutes']:.0f}/{min_mins}m")
            if req_all_finished and remaining_due_today is not None:
                parts.append(f"{remaining_due_today} due left")
            badge_text = "Today: " + " · ".join(parts)
        today_badge = f'<span class="srh-today-inline" style="color:{badge_color};">{badge_text}</span>'

    return f"""
    <section id="stricter-review-heatmap-root" class="srh-wrap">
      <style>
        #stricter-review-heatmap-root.srh-wrap {{
          width: 634px;
          max-width: 100%;
          margin: 24px auto 16px;
          padding: 0;
          border: none;
          background: transparent;
          font-family: inherit;
          text-align: center;
          position: relative;
          box-sizing: border-box;
        }}
        #stricter-review-heatmap-root .srh-topbar {{
          display: grid;
          grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
          align-items: center;
          gap: 8px;
          height: 24px;
          min-height: 24px;
          max-height: 24px;
          margin-bottom: 10px;
          overflow: hidden;
        }}
        #stricter-review-heatmap-root .srh-left {{
          justify-self: start;
          min-width: 0;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }}
        #stricter-review-heatmap-root .srh-nav {{
          display: inline-flex;
          align-items: center;
          gap: 5px;
          justify-self: center;
          height: 22px;
        }}
        #stricter-review-heatmap-root .srh-actions {{
          display: inline-flex;
          align-items: center;
          gap: 6px;
          justify-self: end;
          height: 22px;
        }}
        #stricter-review-heatmap-root .srh-btn,
        #stricter-review-heatmap-root .srh-btn:hover,
        #stricter-review-heatmap-root .srh-btn:focus,
        #stricter-review-heatmap-root .srh-btn:active {{
          width: 26px !important;
          height: 22px !important;
          min-width: 26px !important;
          max-width: 26px !important;
          min-height: 22px !important;
          max-height: 22px !important;
          border: none !important;
          border-radius: 4px !important;
          box-shadow: none !important;
          transform: none !important;
          margin: 0 !important;
          padding: 0 !important;
          box-sizing: border-box !important;
          -webkit-appearance: none !important;
          appearance: none !important;
          background: rgba(128, 128, 128, 0.14);
          color: inherit;
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          line-height: 1 !important;
          transition: background-color 140ms ease, opacity 140ms ease !important;
        }}
        #stricter-review-heatmap-root .srh-btn:hover {{
          background: rgba(128, 128, 128, 0.24) !important;
        }}
        #stricter-review-heatmap-root .srh-btn:disabled {{
          opacity: 0.35;
          cursor: default;
        }}
        #stricter-review-heatmap-root .srh-grid-viewport {{
          overflow: hidden;
          width: 100%;
        }}
        @keyframes srhSlideFromLeft {{
          from {{ opacity: 0; transform: translateX(-18px); }}
          to {{ opacity: 1; transform: translateX(0); }}
        }}
        @keyframes srhSlideFromRight {{
          from {{ opacity: 0; transform: translateX(18px); }}
          to {{ opacity: 1; transform: translateX(0); }}
        }}
        @keyframes srhFadeIn {{
          from {{ opacity: 0.25; transform: translateY(3px); }}
          to {{ opacity: 1; transform: translateY(0); }}
        }}
        #stricter-review-heatmap-root .srh-anim-left {{
          animation: srhSlideFromLeft 220ms cubic-bezier(0.22, 1, 0.36, 1);
        }}
        #stricter-review-heatmap-root .srh-anim-right {{
          animation: srhSlideFromRight 220ms cubic-bezier(0.22, 1, 0.36, 1);
        }}
        #stricter-review-heatmap-root .srh-anim-fade {{
          animation: srhFadeIn 200ms cubic-bezier(0.22, 1, 0.36, 1);
        }}
        #stricter-review-heatmap-root .srh-grid {{
          display: grid;
          grid-template-rows: repeat(7, 10px);
          grid-auto-flow: column;
          gap: 2px;
          justify-content: center;
          margin: 0 auto;
        }}
        #stricter-review-heatmap-root .srh-months-row {{
          display: flex;
          flex-wrap: nowrap;
          align-items: flex-start;
          justify-content: center;
          gap: 6px;
          margin: 0 auto 10px;
        }}
        #stricter-review-heatmap-root .srh-months-row .srh-grid {{
          grid-template-rows: repeat(7, 10px);
          gap: 2px;
        }}
        #stricter-review-heatmap-root .srh-months-row .srh-cell {{
          width: 10px;
          height: 10px;
        }}
        #stricter-review-heatmap-root .srh-weekdays {{
          display: grid;
          grid-template-rows: repeat(7, 10px);
          gap: 2px;
          font-size: 9px;
          line-height: 10px;
          opacity: 0.55;
          text-align: right;
          padding-right: 2px;
          user-select: none;
          flex-shrink: 0;
        }}
        #stricter-review-heatmap-root .srh-month-block {{
          display: flex;
          flex-direction: column;
          align-items: center;
          flex-shrink: 0;
        }}
        #stricter-review-heatmap-root .srh-month-label {{
          font-size: 10px;
          opacity: 0.55;
          margin-top: 5px;
          white-space: nowrap;
        }}
        #stricter-review-heatmap-root .srh-cell {{
          width: 10px;
          height: 10px;
          border-radius: 2px;
          border: none;
          padding: 0;
          margin: 0;
          box-sizing: border-box;
          position: relative;
          cursor: pointer;
        }}
        #stricter-review-heatmap-root .srh-cell:hover {{
          outline: 1.5px solid currentColor;
          outline-offset: -1px;
          z-index: 2;
        }}
        #stricter-review-heatmap-root .srh-cell-dot::after {{
          content: "";
          position: absolute;
          width: 3px;
          height: 3px;
          border-radius: 50%;
          background: rgba(71, 85, 105, 0.75);
          top: 50%;
          left: 50%;
          transform: translate(-50%, -50%);
        }}
        #stricter-review-heatmap-root .srh-year-label {{
          font-size: 11px;
          opacity: 0.55;
          margin-top: 8px;
          margin-bottom: 10px;
        }}
        #stricter-review-heatmap-root .srh-stats {{
          display: flex;
          flex-wrap: nowrap;
          justify-content: center;
          gap: 22px;
          font-size: 15px;
          line-height: 1.4;
          width: max-content;
          max-width: 100%;
          margin: 0 auto;
          white-space: nowrap;
        }}
        #stricter-review-heatmap-root .srh-today-inline {{
          font-size: 11px;
          font-weight: 600;
          white-space: nowrap;
          line-height: 1;
        }}
        #srh-tooltip {{
          position: fixed;
          z-index: 99999;
          pointer-events: none;
          background: rgba(38, 38, 38, 0.96);
          color: #ffffff;
          padding: 8px 12px;
          border-radius: 6px;
          font-size: 12px;
          line-height: 1.45;
          text-align: center;
          box-shadow: 0 6px 18px rgba(0, 0, 0, 0.28);
          transform: translate(-50%, calc(-100% - 9px));
          display: none;
          white-space: nowrap;
        }}
        #srh-tooltip::after {{
          content: "";
          position: absolute;
          top: 100%;
          left: 50%;
          transform: translateX(-50%);
          border: 5px solid transparent;
          border-top-color: rgba(38, 38, 38, 0.96);
        }}
      </style>

      <div class="srh-topbar">
        <div class="srh-left">{today_badge}</div>
        <div class="srh-nav">
          <button type="button" class="srh-btn" id="srh-prev-year" title="Previous year">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
              <polyline points="15 18 9 12 15 6"/>
            </svg>
          </button>
          <button type="button" class="srh-btn" id="srh-cur-year" title="Current year">
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4">
              <circle cx="12" cy="12" r="7"/>
            </svg>
          </button>
          <button type="button" class="srh-btn" id="srh-next-year" title="Next year">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
              <polyline points="9 18 15 12 9 6"/>
            </svg>
          </button>
        </div>
        <div class="srh-actions">
          <button type="button" class="srh-btn" id="srh-open-settings" title="Stricter Review Heatmap Settings">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
              <line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/>
              <line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/>
              <line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/>
              <line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/>
            </svg>
          </button>
        </div>
      </div>

      <div class="srh-grid-viewport">
        <div id="srh-anim-stage">
          <div id="srh-grid-host"></div>
          <div class="srh-year-label" id="srh-year-label">{current_year}</div>
        </div>
      </div>

      <div class="srh-stats">
        <span>Days qualified: <strong style="color:{colors['level2']};">{summary['qualified_pct']}%</strong></span>
        <span>Longest streak: <strong style="color:{colors['level4']};">{summary['longest_streak']} days</strong></span>
        <span>Current streak: <strong style="color:{colors['level4']};">{summary['current_streak']} days</strong></span>
      </div>

      <div id="srh-tooltip"></div>

      <script>
        (function() {{
          const data = {payload};
          const rootEl = document.getElementById("stricter-review-heatmap-root");
          const stage = document.getElementById("srh-anim-stage");
          const gridHost = document.getElementById("srh-grid-host");
          const yearLabel = document.getElementById("srh-year-label");
          const tooltip = document.getElementById("srh-tooltip");
          const prevBtn = document.getElementById("srh-prev-year");
          const curBtn = document.getElementById("srh-cur-year");
          const nextBtn = document.getElementById("srh-next-year");
          const years = Array.from(new Set(data.days.map(d => Number(d.date.slice(0, 4))))).sort((a,b) => a-b);
          const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
          const WEEKDAYS = ["M", "T", "W", "T", "F", "S", "S"];
          const MONTHLY_COUNT = 9;
          const dayByDate = Object.create(null);
          data.days.forEach(d => {{ dayByDate[d.date] = d; }});
          const todayYear = Number(data.todayIso.slice(0, 4));
          const todayMonth = Number(data.todayIso.slice(5, 7));
          const toYm = (y, m1to12) => y * 12 + (m1to12 - 1);
          const homeMonthStart = toYm(todayYear, todayMonth) - 4;
          const minMonthStart = years.length ? toYm(years[0], 1) : homeMonthStart;
          let activeYear = data.currentYear;
          let activeMonthStart = homeMonthStart;
          let hoverTimer = null;

          const isDark = document.body.classList.contains("nightMode") || document.documentElement.classList.contains("nightMode");
          const hasReviewHeatmapAbove = Boolean(
            document.querySelector("#reviewHeatmap, #review_heatmap, .review-heatmap")
          );
          if (hasReviewHeatmapAbove && rootEl) {{
            rootEl.style.marginTop = "44px";
          }}

          function formatDatePretty(iso) {{
            const parts = iso.split("-").map(Number);
            const d = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
            return d.toLocaleDateString("en-US", {{
              weekday: "long",
              month: "long",
              day: "numeric",
              year: "numeric",
              timeZone: "UTC"
            }});
          }}

          function clearTipTimer() {{
            if (hoverTimer !== null) {{
              clearTimeout(hoverTimer);
              hoverTimer = null;
            }}
          }}

          function showTip(el, day) {{
            const dateStr = formatDatePretty(day.date);
            const mins = Number(day.minutes || 0).toFixed(1);
            let statusLine = "";
            if (day.status === "qualified") {{
              statusLine = '<div style="color:#86efac;font-size:11px;margin-top:2px;">Goal met (' + mins + ' min)</div>';
            }} else if (day.status === "failed") {{
              const why = (day.reasons || []).join(", ");
              statusLine = '<div style="color:#fca5a5;font-size:11px;margin-top:2px;">Missed goal: ' + why + '</div>';
            }} else if (day.status === "future") {{
              statusLine = '<div style="color:#a3a3a3;font-size:11px;margin-top:2px;">Upcoming day</div>';
            }} else {{
              statusLine = '<div style="color:#a3a3a3;font-size:11px;margin-top:2px;">No reviews</div>';
            }}
            tooltip.innerHTML =
              '<div><strong>' + Number(day.cards).toLocaleString() + '</strong> cards reviewed</div>' +
              '<div style="opacity:0.9;">on ' + dateStr + '</div>' +
              statusLine;
            const rect = el.getBoundingClientRect();
            tooltip.style.left = (rect.left + rect.width / 2) + "px";
            tooltip.style.top = rect.top + "px";
            tooltip.style.display = "block";
          }}

          function scheduleTip(el, day) {{
            clearTipTimer();
            hoverTimer = setTimeout(() => showTip(el, day), 180);
          }}

          function hideTip() {{
            clearTipTimer();
            tooltip.style.display = "none";
          }}

          function createCell(day) {{
            const cell = document.createElement("div");
            cell.className = "srh-cell";
            if (day.status === "qualified") {{
              const lvl = Math.min(4, Math.max(1, day.level || 1));
              cell.style.background = data.colors["level" + lvl];
            }} else if (day.status === "failed") {{
              const rawMissed = String(data.colors.missed || "#d0d0d0").toLowerCase();
              const missedCol = (isDark && (rawMissed === "#d0d0d0" || rawMissed === "#c6c6c6"))
                ? "#454545"
                : data.colors.missed;
              cell.style.background = missedCol;
              if (data.missedStyle === "tint") {{
                cell.style.opacity = "0.72";
              }} else if (data.missedStyle === "dot") {{
                cell.classList.add("srh-cell-dot");
              }}
            }} else if (day.status === "future") {{
              cell.style.background = isDark ? "rgba(255,255,255,0.09)" : "rgba(0,0,0,0.12)";
            }} else {{
              cell.style.background = isDark ? "rgba(255,255,255,0.14)" : "#d0d0d0";
            }}

            if (day.date === data.todayIso) {{
              cell.style.outline = "1.5px solid currentColor";
              cell.style.outlineOffset = "-1px";
            }}

            cell.addEventListener("mouseenter", () => scheduleTip(cell, day));
            cell.addEventListener("mouseleave", hideTip);
            return cell;
          }}

          function pad2(n) {{
            return n < 10 ? "0" + n : String(n);
          }}

          function updateNavButtons() {{
            if (data.calendarView === "months") {{
              if (prevBtn) prevBtn.disabled = activeMonthStart <= minMonthStart;
              if (nextBtn) nextBtn.disabled = activeMonthStart >= homeMonthStart;
              return;
            }}
            const idx = years.indexOf(activeYear);
            if (prevBtn) prevBtn.disabled = idx <= 0;
            if (nextBtn) nextBtn.disabled = idx < 0 || idx >= years.length - 1;
          }}

          function triggerStageAnim(dir) {{
            if (stage && dir && dir !== "none") {{
              stage.classList.remove("srh-anim-left", "srh-anim-right", "srh-anim-fade");
              void stage.offsetWidth;
              stage.classList.add(
                dir === "left" ? "srh-anim-left" : dir === "right" ? "srh-anim-right" : "srh-anim-fade"
              );
            }}
          }}

          function renderMonthsWindow(startYm, dir) {{
            hideTip();
            activeMonthStart = startYm;
            if (yearLabel) yearLabel.style.display = "none";
            updateNavButtons();
            triggerStageAnim(dir);
            gridHost.innerHTML = "";

            const rowEl = document.createElement("div");
            rowEl.className = "srh-months-row";

            const wd = document.createElement("div");
            wd.className = "srh-weekdays";
            WEEKDAYS.forEach(ch => {{
              const s = document.createElement("span");
              s.textContent = ch;
              wd.appendChild(s);
            }});
            rowEl.appendChild(wd);

            for (let offset = 0; offset < MONTHLY_COUNT; offset++) {{
              const ym = startYm + offset;
              const mYear = Math.floor(ym / 12);
              const mIdx = ((ym % 12) + 12) % 12;
              const mNum = mIdx + 1;
              const daysInMonth = new Date(Date.UTC(mYear, mNum, 0)).getUTCDate();
              const shortY = String(mYear).slice(-2);

              const block = document.createElement("div");
              block.className = "srh-month-block";
              const grid = document.createElement("div");
              grid.className = "srh-grid";

              const firstDow = new Date(Date.UTC(mYear, mIdx, 1)).getUTCDay();
              const pad = (firstDow + 6) % 7;
              for (let i = 0; i < pad; i++) {{
                const sp = document.createElement("div");
                sp.style.width = "10px";
                sp.style.height = "10px";
                grid.appendChild(sp);
              }}

              for (let dNum = 1; dNum <= daysInMonth; dNum++) {{
                const iso = mYear + "-" + pad2(mNum) + "-" + pad2(dNum);
                const day = dayByDate[iso] || {{
                  date: iso,
                  cards: 0,
                  minutes: 0,
                  status: iso > data.todayIso ? "future" : "rest",
                  level: 0,
                  reasons: []
                }};
                grid.appendChild(createCell(day));
              }}

              const lbl = document.createElement("div");
              lbl.className = "srh-month-label";
              lbl.textContent = MONTHS[mIdx] + " '" + shortY;

              block.appendChild(grid);
              block.appendChild(lbl);
              rowEl.appendChild(block);
            }}

            gridHost.appendChild(rowEl);
          }}

          function renderYear(year, dir) {{
            hideTip();
            activeYear = year;
            if (yearLabel) {{
              yearLabel.style.display = "";
              yearLabel.textContent = String(year);
            }}
            updateNavButtons();
            triggerStageAnim(dir);

            gridHost.innerHTML = "";
            const yearDays = data.days.filter(d => Number(d.date.slice(0, 4)) === year);
            if (!yearDays.length) return;

            const grid = document.createElement("div");
            grid.className = "srh-grid";
            const firstParts = yearDays[0].date.split("-").map(Number);
            const dow = new Date(Date.UTC(firstParts[0], firstParts[1] - 1, firstParts[2])).getUTCDay();
            const pad = (dow + 6) % 7;
            for (let i = 0; i < pad; i++) {{
              const sp = document.createElement("div");
              sp.style.width = "10px";
              sp.style.height = "10px";
              grid.appendChild(sp);
            }}

            yearDays.forEach(day => grid.appendChild(createCell(day)));
            gridHost.appendChild(grid);
          }}

          if (prevBtn) prevBtn.onclick = function() {{
            if (data.calendarView === "months") {{
              if (activeMonthStart > minMonthStart) {{
                renderMonthsWindow(Math.max(minMonthStart, activeMonthStart - MONTHLY_COUNT), "left");
              }}
              return;
            }}
            const idx = years.indexOf(activeYear);
            if (idx > 0) renderYear(years[idx - 1], "left");
          }};
          if (curBtn) curBtn.onclick = function() {{
            if (data.calendarView === "months") {{
              if (activeMonthStart !== homeMonthStart) renderMonthsWindow(homeMonthStart, "fade");
              return;
            }}
            if (activeYear !== data.currentYear) renderYear(data.currentYear, "fade");
          }};
          if (nextBtn) nextBtn.onclick = function() {{
            if (data.calendarView === "months") {{
              if (activeMonthStart < homeMonthStart) {{
                renderMonthsWindow(Math.min(homeMonthStart, activeMonthStart + MONTHLY_COUNT), "right");
              }}
              return;
            }}
            const idx = years.indexOf(activeYear);
            if (idx >= 0 && idx < years.length - 1) renderYear(years[idx + 1], "right");
          }};
          document.getElementById("srh-open-settings").onclick = function() {{
            if (typeof pycmd === "function") pycmd("stricter_review_heatmap_open_settings");
          }};

          if (data.calendarView === "months") {{
            renderMonthsWindow(homeMonthStart, "none");
          }} else {{
            renderYear(activeYear, "none");
          }}
        }})();
      </script>
    </section>
    """


def on_deck_browser_will_render_content(deck_browser: Any, content: Any) -> None:
    if not mw.col:
        return

    cfg = _get_config()
    rows, today_iso, remaining_due, completion_map = query_anki_revlog(mw.col, cfg)
    summary = compute_strict_summary(
        rows,
        today_iso,
        cfg,
        remaining_due_today=remaining_due,
        completion_map=completion_map,
    )
    content.stats += _render_widget_html(summary, cfg, remaining_due_today=remaining_due)


def on_overview_will_render_content(overview: Any, content: Any) -> None:
    if not mw.col:
        return

    cfg = _get_config()
    if not bool(cfg.get("show_in_deck_overview", True)):
        return

    current_deck = mw.col.decks.current()
    deck_name = str(current_deck.get("name", "")) if isinstance(current_deck, dict) else ""
    if not deck_name:
        return

    rows, today_iso, remaining_due, completion_map = query_anki_revlog(
        mw.col, cfg, target_deck_name=deck_name
    )
    summary = compute_strict_summary(
        rows,
        today_iso,
        cfg,
        remaining_due_today=remaining_due,
        completion_map=completion_map,
    )
    content.table += _render_widget_html(summary, cfg, remaining_due_today=remaining_due)


def _snapshot_completion_state() -> None:
    try:
        if not mw.col:
            return
        cfg = _get_config()
        query_anki_revlog(mw.col, cfg)
        if bool(cfg.get("show_in_deck_overview", True)):
            current_deck = mw.col.decks.current()
            deck_name = str(current_deck.get("name", "")) if isinstance(current_deck, dict) else ""
            if deck_name:
                query_anki_revlog(mw.col, cfg, target_deck_name=deck_name)
    except Exception:
        pass


def open_settings() -> None:
    dlg = StricterReviewHeatmapSettingsDialog(mw)
    if dlg.exec():
        cfg = _get_config()
        mw.addonManager.writeConfig(__name__, dlg.updated_config(cfg))
        if mw.state == "deckBrowser":
            mw.deckBrowser.refresh()
        elif mw.state == "overview":
            mw.overview.refresh()


def _on_js_message(handled: tuple, message: str, context: Any):
    if message == "stricter_review_heatmap_open_settings":
        open_settings()
        return (True, None)
    return handled


def _on_preferences_did_update(*args: Any, **kwargs: Any) -> None:
    try:
        if mw.state == "deckBrowser":
            mw.deckBrowser.refresh()
        elif mw.state == "overview":
            mw.overview.refresh()
    except Exception:
        pass


def _init_addon() -> None:
    gui_hooks.deck_browser_will_render_content.append(on_deck_browser_will_render_content)
    gui_hooks.overview_will_render_content.append(on_overview_will_render_content)
    gui_hooks.reviewer_will_end.append(_snapshot_completion_state)
    gui_hooks.profile_will_close.append(_snapshot_completion_state)
    gui_hooks.webview_did_receive_js_message.append(_on_js_message)
    pref_hook = getattr(gui_hooks, "preferences_did_update", None)
    if pref_hook is not None:
        pref_hook.append(_on_preferences_did_update)
    action = QAction("Stricter Review Heatmap Settings...", mw)
    action.triggered.connect(open_settings)
    mw.form.menuTools.addAction(action)


gui_hooks.main_window_did_init.append(_init_addon)
`;

  return [
    {
      name: '__init__.py',
      language: 'python',
      content: initPy,
      description: 'Renders cleanly below existing add-ons with symmetrical SVG nav buttons, 180ms hover delay tooltips, smooth year transitions, and optional single-line monthly blocks view.',
    },
    {
      name: 'streak_engine.py',
      language: 'python',
      content: streakEnginePy,
      description: 'Aggregates all study years from revlog while excluding selected decks and applying auto/fixed color grading.',
    },
    {
      name: 'settings_dialog.py',
      language: 'python',
      content: settingsDialogPy,
      description: '3-tab PyQt settings dialog featuring Exclude Decks + Choose Deck dialog, Monthly Blocks view, custom colors, and Restore Defaults.',
    },
    {
      name: 'config.json',
      language: 'json',
      content: configJson,
      description: 'Default add-on configuration shipped inside the package.',
    },
    {
      name: 'config.md',
      language: 'markdown',
      content: configMd,
      description: 'Documentation shown inside Anki Tools -> Add-ons -> Config.',
    },
    {
      name: 'manifest.json',
      language: 'json',
      content: manifestJson,
      description: 'Anki add-on package manifest for Stricter Review Heatmap.',
    },
  ];
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

export function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

export function buildZipArchive(files: Array<{ name: string; content: string }>): Uint8Array {
  const encoder = new TextEncoder();
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;

  for (const file of files) {
    const nameBytes = encoder.encode(file.name);
    const dataBytes = encoder.encode(file.content);
    const crc = crc32(dataBytes);

    const localHeader = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(localHeader.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0x0800, true);
    lv.setUint16(8, 0, true);
    lv.setUint16(10, 0, true);
    lv.setUint16(12, 0, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, dataBytes.length, true);
    lv.setUint32(22, dataBytes.length, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    localHeader.set(nameBytes, 30);

    localParts.push(localHeader, dataBytes);

    const centralHeader = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(centralHeader.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, 0, true);
    cv.setUint16(14, 0, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, dataBytes.length, true);
    cv.setUint32(24, dataBytes.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    centralHeader.set(nameBytes, 46);

    centralParts.push(centralHeader);
    offset += localHeader.length + dataBytes.length;
  }

  const centralSize = centralParts.reduce((sum, p) => sum + p.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, files.length, true);
  ev.setUint16(10, files.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  const totalSize = offset + centralSize + eocd.length;
  const result = new Uint8Array(totalSize);
  let cursor = 0;
  for (const part of localParts) {
    result.set(part, cursor);
    cursor += part.length;
  }
  for (const part of centralParts) {
    result.set(part, cursor);
    cursor += part.length;
  }
  result.set(eocd, cursor);
  return result;
}
