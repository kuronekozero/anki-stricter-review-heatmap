import test from 'node:test';
import assert from 'node:assert/strict';
import { ADDON_VERSION, buildZipArchive, generateAddonFiles } from './ankiAddonGenerator';

test('generateAddonFiles packages Stricter Review Heatmap with complete rename and intact features', () => {
  const files = generateAddonFiles();

  const names = files.map((f) => f.name);
  assert.deepEqual(names, [
    '__init__.py',
    'streak_engine.py',
    'settings_dialog.py',
    'config.json',
    'config.md',
    'manifest.json',
  ]);

  assert.equal(ADDON_VERSION, '1.2.0');

  const manifestFile = files.find((f) => f.name === 'manifest.json')!;
  const manifest = JSON.parse(manifestFile.content);
  assert.equal(manifest.package, 'stricter_review_heatmap');
  assert.equal(manifest.name, 'Stricter Review Heatmap');
  assert.equal(manifest.human_version, '1.2.0');
  assert.equal(manifest.min_point_version, 50);

  const configFile = files.find((f) => f.name === 'config.json')!;
  const parsedCfg = JSON.parse(configFile.content);
  assert.equal(parsedCfg.require_all_cards_finished, false);
  assert.equal(parsedCfg.min_cards, 100);
  assert.equal(parsedCfg.min_minutes, 30);
  assert.equal(parsedCfg.rule_mode, 'and');
  assert.deepEqual(parsedCfg.excluded_deck_names, []);
  assert.equal(parsedCfg.calendar_view, 'continuous');
  assert.equal(parsedCfg.show_in_deck_overview, true);
  assert.equal(parsedCfg.color_palette, 'emerald');
  assert.equal(parsedCfg.custom_colors.level4, '#064e3b');
  assert.equal(parsedCfg.placement, undefined);
  assert.equal(parsedCfg.rollover_hour, undefined);
  assert.equal(parsedCfg.custom_colors.missed, '#d0d0d0');

  const configMd = files.find((f) => f.name === 'config.md')!;
  assert.ok(configMd.content.includes('# Stricter Review Heatmap (1.2.0)'));
  assert.ok(configMd.content.includes('Preferences -> Review -> Next day starts at'));
  assert.ok(configMd.content.includes('MIT License'));
  assert.ok(configMd.content.includes('https://github.com/kuronekozero/anki-stricter-review-heatmap'));
  assert.ok(configMd.content.includes('Tools -> Stricter Review Heatmap Settings...'));

  const enginePy = files.find((f) => f.name === 'streak_engine.py')!;
  assert.ok(enginePy.content.includes('"missed": "#d0d0d0"'));
  assert.ok(enginePy.content.includes('LEGACY_PALE_MISSED'));
  assert.ok(enginePy.content.includes('BUILTIN_THEMES["emerald"]'));
  assert.ok(enginePy.content.includes('require_all_cards_finished'));
  assert.ok(enginePy.content.includes('get_remaining_due_today'));
  assert.ok(enginePy.content.includes('_subtree_due_excluding'));
  assert.ok(enginePy.content.includes('def get_anki_rollover_hour(col: Any) -> int:'));
  assert.ok(enginePy.content.includes("'-{rollover} hours'"));

  const initPy = files.find((f) => f.name === '__init__.py')!;
  assert.ok(initPy.content.includes('from .settings_dialog import StricterReviewHeatmapSettingsDialog'));
  assert.ok(initPy.content.includes('stricter-review-heatmap-root'));
  assert.ok(initPy.content.includes('stricter_review_heatmap_open_settings'));
  assert.ok(initPy.content.includes('Stricter Review Heatmap Settings...'));
  assert.ok(initPy.content.includes('overview_will_render_content'));
  assert.ok(initPy.content.includes('on_overview_will_render_content'));
  assert.ok(initPy.content.includes('preferences_did_update'));
  assert.ok(initPy.content.includes('mw.overview.refresh()'));
  assert.ok(initPy.content.includes('srh-tooltip'));
  assert.ok(initPy.content.includes('setTimeout(() => showTip(el, day), 180)'));
  assert.ok(!initPy.content.includes('Daily average:'));
  assert.ok(initPy.content.includes('srh-months-row'));
  assert.ok(initPy.content.includes('MONTHLY_COUNT = 9;'));
  assert.ok(initPy.content.includes('homeMonthStart = toYm(todayYear, todayMonth) - 4;'));
  assert.ok(initPy.content.includes('renderMonthsWindow'));
  assert.ok(initPy.content.includes('flex-wrap: nowrap;'));
  assert.ok(initPy.content.includes('minmax(0, 1fr) auto minmax(0, 1fr)'));
  assert.ok(!initPy.content.includes('ssh-'));
  assert.ok(!initPy.content.includes('StrictStreak'));

  const dialogPy = files.find((f) => f.name === 'settings_dialog.py')!;
  assert.ok(dialogPy.content.includes('class StricterReviewHeatmapSettingsDialog(QDialog):'));
  assert.ok(dialogPy.content.includes('self.setWindowTitle("Stricter Review Heatmap Settings")'));
  assert.ok(dialogPy.content.includes('Count day only after every single card is finished'));
  assert.ok(dialogPy.content.includes('Show heatmap in deck overview (tracks selected deck)'));
  assert.ok(dialogPy.content.includes('Exclude decks from main heatmap'));
  assert.ok(dialogPy.content.includes('Colors && Grade'));
  assert.ok(dialogPy.content.includes('min-width: 0px;'));
  assert.ok(dialogPy.content.includes('QGroupBox("About")'));
  assert.ok(dialogPy.content.includes('QLabel("v1.2.0")'));
  assert.ok(dialogPy.content.includes('License: MIT'));
  assert.ok(dialogPy.content.includes('https://github.com/kuronekozero/anki-stricter-review-heatmap'));
  assert.ok(dialogPy.content.includes('RestoreDefaults'));
  assert.ok(dialogPy.content.includes('Show heatmap as monthly blocks'));
  assert.ok(!dialogPy.content.includes('Screen placement'));
});

test('buildZipArchive produces valid ZIP signature and EOCD entry count', () => {
  const files = generateAddonFiles().map((f) => ({
    name: f.name,
    content: f.content,
  }));
  const zipBytes = buildZipArchive(files);

  assert.equal(zipBytes[0], 0x50);
  assert.equal(zipBytes[1], 0x4b);
  assert.equal(zipBytes[2], 0x03);
  assert.equal(zipBytes[3], 0x04);

  const eocdOffset = zipBytes.length - 22;
  const view = new DataView(zipBytes.buffer);
  assert.equal(view.getUint32(eocdOffset, true), 0x06054b50);
  assert.equal(view.getUint16(eocdOffset + 8, true), files.length);
  assert.equal(view.getUint16(eocdOffset + 10, true), files.length);
});
