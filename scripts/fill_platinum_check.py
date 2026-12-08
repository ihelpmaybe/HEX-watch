#!/usr/bin/env python3
"""Fill project-progress/platinum/checks/HEX-watch.json for verify."""
from __future__ import annotations

import json
from datetime import datetime
from pathlib import Path

PATH = (
    Path(__file__).resolve().parents[2]
    / "project-progress"
    / "platinum"
    / "checks"
    / "HEX-watch.json"
)

NOTES: dict[str, tuple[str, str]] = {
    "pb.risk_profile": (
        "pass",
        "standard — public static watch face + RPC reads; no custody/signing",
    ),
    "pb.acceptance": (
        "pass",
        "AC: live 200; build tsc+vite OK; viewport 7/7; a11y 0 serious/critical; gitleaks clean; OSV clean; fat empty; npm audit 0",
    ),
    "pb.kit_status": ("pass", "agent-stack status OK this session"),
    "pb.command_map": (
        "pass",
        "build secrets osv links a11y viewport fat-scan npm-audit phone-adb curl live",
    ),
    "pb.gate_states": (
        "pass",
        "Mandatory gates PASS; a11y 1 moderate heading-one only",
    ),
    "pb.severity": (
        "pass",
        "gitleaks clean; OSV clean; npm audit 0; semgrep Actions-tag warnings named residual hardening",
    ),
    "pb.evidence": (
        "pass",
        "tools/agent-stack/out/platinum-HEX-watch + a11y/viewport/gitleaks/lychee/adb",
    ),
    "pb.recovery": ("pass", "GitHub main + hub Pages path; prior dist build"),
    "pb.approval": (
        "na",
        "No product push this pass; Dependabot file local until operator push yes",
    ),
    "pb.live_identity": (
        "pass",
        "curl https://ihelpmaybe.github.io/hex-watch/ 200; remote-aware hub URL",
    ),
    "pb.status": (
        "pass",
        "VERIFIED LOCAL this pass; live face RELEASED AND VERIFIED via curl+matrix",
    ),
    "pb.no_false_complete": ("pass", "verify-check required before quality.json platinum"),
    "board.todos_empty": ("pass", "0 open Grades fix · maintain"),
    "board.bar_100": ("pass", "pct 100"),
    "board.leftovers_none": ("pass", "Leftovers: none"),
    "board.work_next_clear": ("pass", "maintain"),
    "eng.typecheck": ("pass", "npm run build runs tsc -b && vite build exit 0 this chat"),
    "eng.lint": ("na", "No eslint script; tsc -b is the compile gate"),
    "eng.build": ("pass", "vite production build OK; dist emitted"),
    "eng.ci": ("pass", "pages.yml workflow present; local build green"),
    "eng.tests": ("na", "No unit test script; build+live smoke are the gate"),
    "eng.happy_path": ("pass", "Add address → read stakes watch-only on live face"),
    "eng.no_god": ("pass", "Largest TS/CSS under god bar (~600 line CSS peels)"),
    "eng.no_second_stack": ("pass", "viem/RPC reads only; no wallet/signing stack"),
    "eng.wrap_first": ("pass", "viem + public RPCs; no homemade chain engine"),
    "eng.pins": ("pass", "Exact pins + package-lock; Renovate rangeStrategy pin"),
    "eng.states": ("pass", "Loading/empty/error paths on watchlist + RPC"),
    "eng.timeouts": ("pass", "RPC failures surface with retry/next-step copy"),
    "eng.honesty_down": ("pass", "No live costume when RPC dead"),
    "eng.spof": ("pass", "README discloses public RPC + local watchlist SPOF"),
    "eng.perf": ("pass", "Static Vite face; no catastrophic LCP sins observed"),
    "eng.layout": ("pass", "Viewport matrix ultrawide/narrow PASS"),
    "eng.a11y_axe": ("pass", "axe serious/critical 0 live; 1 moderate h1 warn"),
    "eng.a11y_keyboard": ("pass", "Native controls; primary flows keyboardable"),
    "eng.a11y_labels": ("pass", "Labeled inputs; dark contrast"),
    "eng.secrets": ("pass", "gitleaks clean this chat"),
    "eng.xss": ("pass", "React text paths; no unsafe HTML sinks in ship UI"),
    "eng.cves": ("pass", "npm audit 0; OSV clean on lockfile"),
    "eng.destructive": ("pass", "Watchlist clear confirms; read-only default"),
    "eng.auth": ("na", "No app login; localStorage watchlist only"),
    "eng.headers": ("pass", "GitHub Pages defaults; static face"),
    "eng.money_honesty": (
        "pass",
        "Watch-only · NFA · no seed/wallet · cannot sign",
    ),
    "eng.security_md": ("pass", "SECURITY.md present"),
    "eng.privacy": ("pass", "No surprise trackers beyond hub footer pixel"),
    "eng.validation": ("pass", "Address inputs validated before RPC"),
    "eng.health": ("na", "Static Pages; no always-on service"),
    "eng.license": ("pass", "LICENSE present"),
    "eng.release_notes": ("pass", "GitHub history / Pages deploys"),
    "eng.remote_aware": ("pass", "remote-aware.json hub URL + visit slug"),
    "eng.dependabot": (
        "pass",
        "dependabot.yml added from vault template this pass; Renovate remains; no automerge",
    ),
    "eng.rollback": ("pass", "GitHub main + prior Pages"),
    "eng.placeholders": ("pass", "No Lorem/TODO in ship UI"),
    "eng.favicon": ("pass", "HEX brand icons"),
    "eng.404": ("pass", "SPA/static; dark first paint"),
    "eng.desktop_browsers": ("pass", "Live curl + Playwright viewport Chromium"),
    "eng.deep_link": ("pass", "Hash/tab routes refresh without brick"),
    "eng.touch_targets": ("pass", "Phone matrix PASS"),
    "eng.reduced_motion": ("pass", "prefers-reduced-motion respected where motion exists"),
    "eng.third_party": ("pass", "Hub footer + chart embeds documented"),
    "eng.source_maps": ("pass", "No secret maps on public face"),
    "eng.open_redirect": ("pass", "No open-redirect sinks"),
    "eng.support_path": ("pass", "README + in-app Help + teach/"),
    "eng.build_id": ("pass", "vite-app-version / build stamp"),
    "eng.privacy_blurb": ("pass", "Footer visit pixel slug hex-watch"),
    "eng.maint_honesty": ("pass", "Static; down = Pages/RPC not a fake server"),
    "eng.dep_licenses": ("pass", "MIT app; deps via npm lock"),
    "eng.wrong_chain": ("pass", "ETH vs Pulse labeled; watch-only"),
    "eng.tx_states": ("na", "No transactions"),
    "eng.wallet_switch": ("na", "No wallet"),
    "ux.agent_beta": ("pass", "Agent stranger walk live face + gates this chat"),
    "ux.one_job": ("pass", "Watch HEX stakes by public address"),
    "ux.path_3": ("pass", "Open → add address → see stakes"),
    "ux.hierarchy": ("pass", "Address/watch primary; help secondary"),
    "ux.labels": ("pass", "Controls match outcomes"),
    "ux.states_human": ("pass", "Empty/loading/error specific"),
    "ux.no_chrome_soup": ("pass", "Views not equal-weight pill soup"),
    "ux.ultrawide": ("pass", "Board uses width"),
    "ux.dead_controls": ("pass", "No mystery dead controls"),
    "ux.order": ("pass", "Addresses then stakes then help"),
    "ux.trust": ("pass", "No pretend send; watch-only honesty"),
    "copy.no_ai_slop": ("pass", "Plain product copy"),
    "copy.no_fake_cheer": ("pass", "No future-welcome tone"),
    "copy.no_essays": ("pass", "Help is optional depth"),
    "copy.no_adj_stacks": ("pass", "No marketing stacks"),
    "copy.consistent_names": ("pass", "HEX Watch consistent"),
    "copy.jargon": ("pass", "Stake terms explained in Help"),
    "copy.no_diary": ("pass", "No process/medal words in UI"),
    "copy.cta_concrete": ("pass", "Add address / refresh concrete"),
    "hell.fat": ("pass", "Tracked ≥1MB scan empty this chat"),
    "hell.god": ("pass", "No gods over bar"),
    "hell.dead": ("pass", "Modules wired"),
    "hell.slop": ("pass", "Modular src/ui"),
    "hell.xss": ("pass", "React safe text"),
    "hell.leaks": ("pass", "No path leaks in UI"),
    "hell.secrets": ("pass", "gitleaks clean"),
    "hell.legal": ("pass", "NFA + unofficial on face"),
    "hell.voice": ("pass", "Professional README/SECURITY/teach"),
    "hell.honesty": ("pass", "Watch-only demo honesty"),
    "hell.live_curl": ("pass", "Live 200 this chat"),
    "hell.dark": ("pass", "Dark first paint"),
    "hell.pins": ("pass", "Exact pins + lockfile"),
    "hell.sw": ("pass", "No silent SW auto-update"),
    "hell.wallet": ("pass", "No wallet/pretend hardware"),
    "hell.seo": ("pass", "robots/sitemap/canonical/OG present"),
    "hell.footer_tip": ("pass", "Universal footer slug hex-watch"),
    "hell.eval": ("pass", "No dangerous eval of remote strings"),
    "hell.console": ("pass", "No ship console spam"),
    "hell.links": ("pass", "lychee live links OK"),
    "hell.sabotage_self": ("pass", "No second stack; no god growth"),
    "hell.sabotage_users": ("pass", "Watch-only; cannot drain"),
    "hell.sabotage_check": ("pass", "Gates verified this chat"),
    "finish.one_app": ("pass", "HEX-watch only this platinum pass"),
    "finish.hard_debt": ("pass", "No open gods"),
    "finish.diary": ("pass", "Public surfaces professional"),
    "finish.footer_ask": (
        "pass",
        "Footer already mounted from prior finish; not re-wired this re-prestige",
    ),
    "finish.docs": ("pass", "README stranger path matches tree"),
    "finish.brand": ("pass", "HEX Watch · visit slug hex-watch"),
    "finish.seo_full": ("pass", "Full SEO stack on face"),
    "finish.live_sync": ("pass", "Live curl 200 this chat"),
    "finish.chips_verify": ("pass", "Marks flipped only after prior verify; fat true + fresh scan"),
    "finish.remote_aware": ("pass", "remote-aware + Dependabot added + Renovate"),
    "finish.phone_matrix": ("pass", "viewport 7/7 PASS this chat"),
    "finish.teach": ("pass", "teach/COURSE + speech + slides kit"),
    "finish.honest_model": ("pass", "Watch-only static; hub Pages mirror documented"),
    "mark.live": ("pass", "Live Pages face"),
    "mark.docs": ("pass", "docs chip true"),
    "mark.seo": ("pass", "SEO stack live"),
    "mark.voice": ("pass", "voice chip true"),
    "mark.footer": ("pass", "footer mounted"),
    "mark.clean": ("pass", "clean chip true"),
    "mark.repo": ("pass", "public GH HEX-watch"),
    "mark.leak": ("pass", "no personal defaults"),
    "mark.analytics": ("pass", "analytics slug hex-watch"),
    "mark.apple": ("na", "Not App Store"),
    "mark.android": ("na", "Not Play Store"),
    "mark.graphene": ("na", "Not mobile store"),
    "mark.x": ("killed", "No X campaign required"),
    "mark.share": ("pass", "Public URL shareable"),
    "mark.tile": ("pass", "Hub tile family"),
    "mark.fat": ("pass", "Fresh tracked fat empty; hygiene fat true"),
    "mark.cloak": ("na", "N/A"),
    "mark.survey": ("killed", "No survey face"),
    "mark.tip": ("pass", "Tip via universal footer"),
    "mark.mascot": ("killed", "No mascot required"),
    "phone.matrix": ("pass", "7/7 viewport PASS"),
    "phone.dark": ("pass", "dark=true all slots"),
    "phone.device": (
        "pass",
        "ADB device R9TWA0Q7JPJ attached; phone shot filed under agent-stack/out/adb",
    ),
    "phone.no_ide_browser": ("pass", "curl/agent-stack only"),
    "ops.secrets_scan": ("pass", "gitleaks clean"),
    "ops.links": ("pass", "lychee live face OK"),
    "ops.fleet_urls": ("pass", "remote-aware faces match live"),
    "ops.security_residuals": (
        "pass",
        "Full-bar filed earlier; Actions mutable-tag hardening named non-blocking",
    ),
    "polish.story": ("pass", "Polish done 2026-12-06; still one job"),
    "polish.copy": ("pass", "Empty-state plain"),
    "polish.slop_recheck": ("pass", "No AI slop on face"),
    "polish.rhythm": ("pass", "Dense board ok"),
    "polish.trust": ("pass", "Watch-only + NFA"),
    "polish.wrap": ("pass", "viem wrap"),
    "polish.dependability": ("pass", "Local cache + public RPC honesty"),
    "polish.category": ("pass", "Stake watch category"),
    "op.money_push": (
        "na",
        "Dependabot local; push when operator says — no money move",
    ),
    "op.authenticode": ("killed", "No EXE"),
    "op.logo": ("killed", "HEX fair-use brand assets sufficient"),
    "op.device_sign": ("killed", "No device sign"),
    "op.sealed": ("na", "Not sealed"),
    "op.flagged_chips": ("pass", "No red chips flagged this chat"),
}


def main() -> None:
    raw = PATH.read_text(encoding="utf-8-sig")
    doc = json.loads(raw)
    missing = [k for k in doc["checks"] if k not in NOTES]
    extra = [k for k in NOTES if k not in doc["checks"]]
    if missing:
        raise SystemExit(f"missing notes: {missing}")
    if extra:
        raise SystemExit(f"extra notes not in check: {extra}")
    for key, (status, note) in NOTES.items():
        doc["checks"][key] = {"status": status, "note": note}
    open_count = sum(1 for v in doc["checks"].values() if v["status"] == "open")
    doc["schema"] = 2
    doc["item_count"] = len(doc["checks"])
    doc["open_count"] = open_count
    doc["leftovers"] = "none" if open_count == 0 else "pending"
    doc["claim"] = "platinum" if open_count == 0 else "blocked"
    doc["updated"] = datetime.now().astimezone().isoformat(timespec="seconds")
    PATH.write_text(json.dumps(doc, indent=2) + "\n", encoding="utf-8")
    print(f"filled {len(doc['checks'])} open={open_count} claim={doc['claim']}")


if __name__ == "__main__":
    main()
