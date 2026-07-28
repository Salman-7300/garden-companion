#!/usr/bin/env python3
"""Echter Desktop-/Mobil-Smoke-Test für Garden Companion V1.1.

Voraussetzungen:
  1. `npm run build`
  2. `npm run start -- --hostname 127.0.0.1 --port 3000`
  3. Python-Paket `playwright` und ein Chromium-Browser

Die Diagnose-API wird absichtlich lokal gemockt. So werden UI, Medienaufbereitung,
Journal und Folgeaufgabe geprüft, ohne API-Kosten oder externe Datenübertragung.
"""

from __future__ import annotations

import json
import os
import re
import sys
import time
import urllib.request
from pathlib import Path
from typing import Any

from playwright.sync_api import Browser, BrowserContext, Page, Playwright, expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
BASE_URL = os.environ.get("GARDEN_TEST_URL", "http://127.0.0.1:3000").rstrip("/")
CHROMIUM = os.environ.get("CHROMIUM_PATH", "/usr/bin/chromium")
ARTIFACT_DIR = Path(os.environ.get("GARDEN_TEST_ARTIFACTS", ROOT / "test-artifacts"))
PHOTO = ROOT / "scripts" / "fixtures" / "test-plant.png"
VIDEO = ROOT / "scripts" / "fixtures" / "test-plant.mp4"


def wait_for_server(timeout_seconds: float = 25.0) -> None:
    deadline = time.time() + timeout_seconds
    last_error: Exception | None = None
    while time.time() < deadline:
        try:
            with urllib.request.urlopen(BASE_URL, timeout=2) as response:  # noqa: S310 - local test URL
                if response.status < 500:
                    return
        except Exception as exc:  # pragma: no cover - diagnostic path
            last_error = exc
        time.sleep(0.5)
    raise RuntimeError(f"Garden-Server unter {BASE_URL} nicht erreichbar: {last_error}")


def mock_diagnosis(page: Page) -> list[dict[str, Any]]:
    requests: list[dict[str, Any]] = []

    def handler(route: Any) -> None:
        try:
            payload = route.request.post_data_json or {}
        except Exception:
            payload = {}
        requests.append(payload)
        media_type = payload.get("mediaType")
        if media_type == "video":
            result = (
                "Mock-Videoanalyse: Die sechs Testbilder zeigen eine gleichmäßige "
                "Blattfarbe. Beobachte neue Flecken und prüfe die Erde vor dem Gießen."
            )
        else:
            result = (
                "Mock-Fotoanalyse: Möglich ist leichter Wasserstress. Prüfe die obere "
                "Erdschicht und beobachte die Blattunterseiten in den nächsten Tagen."
            )
        route.fulfill(
            status=200,
            content_type="application/json",
            body=json.dumps({"result": result}, ensure_ascii=False),
            headers={"cache-control": "no-store"},
        )

    page.route("**/api/diagnose", handler)
    return requests


def desktop_test(browser: Browser) -> dict[str, Any]:
    context = browser.new_context(
        viewport={"width": 1440, "height": 1000},
        accept_downloads=True,
        permissions=["clipboard-read", "clipboard-write"],
        locale="de-DE",
    )
    page = context.new_page()
    diagnosis_requests = mock_diagnosis(page)
    page_errors: list[str] = []
    console_errors: list[str] = []
    page.on("pageerror", lambda error: page_errors.append(str(error)))
    page.on(
        "console",
        lambda message: console_errors.append(message.text)
        if message.type == "error"
        else None,
    )

    page.goto(BASE_URL, wait_until="networkidle")
    expect(page.get_by_role("heading", name=re.compile("Deine Pflanzen"))).to_be_visible()

    # Pflanzenspezifisches Profil anwenden und in der Pflanzenakte prüfen.
    page.locator(".main-nav").get_by_role("button", name="Pflanzen").click()
    page.get_by_role("button", name="Pflanze hinzufügen").first.click()
    modal = page.get_by_role("dialog", name="Pflanze hinzufügen")
    modal.get_by_label("Pflanzenname").fill("Tomate")
    expect(modal.get_by_text("PFLEGEPROFIL ERKANNT")).to_be_visible()
    expect(modal.get_by_label("Kategorie")).to_have_value("Gemüse")
    expect(modal.get_by_label("Licht")).to_have_value("Viel Sonne")
    number_inputs = modal.locator('input[type="number"]')
    expect(number_inputs.nth(0)).to_have_value("2")
    expect(number_inputs.nth(1)).to_have_value("14")
    modal.get_by_role("button", name=re.compile("Hinzufügen")).click()
    tomato_heading = page.get_by_role("heading", name="Tomate", exact=True)
    expect(tomato_heading).to_be_visible()
    tomato_heading.locator("xpath=ancestor::article[1]").click()
    detail = page.get_by_role("dialog", name="Tomate")
    expect(detail.get_by_text("PFLANZENSPEZIFISCHES PROFIL")).to_be_visible()
    expect(detail.get_by_text(re.compile("Kraut- und Braunfäule"))).to_be_visible()
    detail.get_by_role("button", name="Schließen").click()

    # Fotoanalyse → Journal → 7-Tage-Nachprüfung.
    page.locator(".main-nav").get_by_role("button", name="Foto-KI").click()
    page.locator('.check-upload input[type="file"]').set_input_files(str(PHOTO))
    expect(page.locator(".check-preview img")).to_be_visible()
    page.locator(".diagnosis-plant-select select").select_option(label="Tomate")
    page.get_by_role("button", name="Gelbe Blätter").click()
    page.get_by_role("button", name="Foto-KI starten").click()
    expect(page.get_by_text(re.compile("Mock-Fotoanalyse"))).to_be_visible(timeout=15_000)
    assert diagnosis_requests[-1].get("mediaType") == "photo"
    assert isinstance(diagnosis_requests[-1].get("image"), str)
    page.locator(".diagnosis-note-field textarea").fill(
        "Seit gestern etwas heller; Standort und Feuchtigkeit werden beobachtet."
    )
    page.get_by_role("button", name="In 7 Tagen erneut prüfen").click()
    expect(page.get_by_text(re.compile("lokalen Journal gespeichert"))).to_be_visible()
    page.get_by_role("button", name="Verlauf ansehen").click()
    expect(page.get_by_role("heading", name="Dein Pflanzenweg")).to_be_visible()
    expect(page.get_by_text(re.compile("Mock-Fotoanalyse"))).to_be_visible()
    expect(page.get_by_text(re.compile("Nachprüfung:"))).to_be_visible()

    snapshot = page.evaluate(
        """() => JSON.parse(localStorage.getItem('garden-companion-state-v3') || '{}')"""
    )
    assert snapshot.get("version") == 3, "Snapshot wurde nicht als V3 gespeichert."
    assert any(item.get("kind") == "diagnosis" for item in snapshot.get("journal", []))
    assert any(
        item.get("action") == "Pflanzen-Check wiederholen"
        for item in snapshot.get("tasks", [])
    )

    # Echtes Video-Decoding und Frame-Extraktion; nur Providerantwort wird gemockt.
    page.locator(".main-nav").get_by_role("button", name="Foto-KI").click()
    page.get_by_role("tab", name="Kurzvideo-Scan").click()
    page.locator('.video-upload input[type="file"]').first.set_input_files(str(VIDEO))
    expect(page.locator(".video-preview video")).to_be_visible()
    page.get_by_role("button", name="Kurzvideo analysieren").click()
    expect(page.get_by_text(re.compile("Mock-Videoanalyse"))).to_be_visible(timeout=20_000)
    assert diagnosis_requests[-1].get("mediaType") == "video"
    assert len(diagnosis_requests[-1].get("images", [])) == 6
    page.get_by_role("button", name="Im Journal speichern").click()
    expect(page.get_by_text(re.compile("lokalen Journal gespeichert"))).to_be_visible()

    # Einstellungen, Rechtstexte und datensparsames Feedback.
    page.get_by_role("button", name=re.compile("Einstellungen")).first.click()
    page.get_by_role("button", name=re.compile("Datenschutz.*Lokale Daten", re.S)).click()
    privacy = page.get_by_role("dialog", name="Datenschutzhinweise")
    expect(privacy.get_by_text("Foto- und Videoanalyse mit OpenAI")).to_be_visible()
    expect(privacy.get_by_text("Wetterdaten mit Open-Meteo")).to_be_visible()
    privacy.get_by_role("button", name="Schließen").click()

    page.get_by_role("button", name=re.compile("Feedback geben.*Ohne", re.S)).click()
    feedback = page.get_by_role("dialog", name="Feedback geben")
    feedback.get_by_label("Dein Feedback").fill("Der Diagnoseverlauf funktioniert im Smoke-Test.")
    expect(feedback.get_by_text("Keine Pflanzenfotos im Feedback")).to_be_visible()
    feedback.get_by_role("button", name="Schließen").click()

    # Backup vollständig exportieren, lokalen Stand löschen und wieder importieren.
    with page.expect_download() as download_info:
        page.get_by_role("button", name="Exportieren").click()
    download = download_info.value
    download_path = download.path()
    assert download_path, "Exportdatei wurde nicht angelegt."
    exported = json.loads(Path(download_path).read_text(encoding="utf-8"))
    assert exported.get("version") == 3
    assert any(item.get("name") == "Tomate" for item in exported.get("plants", []))

    page.once("dialog", lambda dialog: dialog.accept())
    page.get_by_role("button", name="Alles löschen").click()
    expect(page.get_by_text("Deine lokalen Gartendaten wurden gelöscht.")).to_be_visible()
    page.locator('input[type="file"][accept*="json"]').set_input_files(download_path)
    expect(page.get_by_text("Gartendaten wurden importiert.")).to_be_visible()
    page.locator(".main-nav").get_by_role("button", name="Pflanzen").click()
    expect(page.get_by_role("heading", name="Tomate", exact=True)).to_be_visible()

    # Ungültiger Dateityp wird vor einer API-Anfrage blockiert.
    page.locator(".main-nav").get_by_role("button", name="Foto-KI").click()
    page.get_by_role("tab", name="Fotoanalyse").click()
    request_count = len(diagnosis_requests)
    page.locator('.check-upload input[type="file"]').set_input_files(
        {"name": "keine-pflanze.txt", "mimeType": "text/plain", "buffer": b"test"}
    )
    expect(page.get_by_text("Bitte eine Bilddatei auswählen.")).to_be_visible()
    assert len(diagnosis_requests) == request_count

    page.screenshot(path=str(ARTIFACT_DIR / "desktop-v1.1.png"), full_page=True)

    # Service Worker wirklich laden, danach offline neu laden.
    page.goto(BASE_URL, wait_until="networkidle")
    page.evaluate("() => navigator.serviceWorker?.ready")
    page.wait_for_timeout(700)
    context.set_offline(True)
    page.reload(wait_until="domcontentloaded", timeout=20_000)
    expect(page.get_by_text(re.compile("Du bist gerade offline"))).to_be_visible()
    expect(page.get_by_role("button", name="Zur Übersicht")).to_be_visible()
    context.set_offline(False)

    # Offline-Netzwerkfehler sind erwartbar; echte Laufzeitfehler dürfen nicht auftreten.
    unexpected_console = [
        item
        for item in console_errors
        if "Failed to load resource" not in item
        and "ERR_INTERNET_DISCONNECTED" not in item
    ]
    assert not page_errors, f"JavaScript-Seitenfehler: {page_errors}"
    assert not unexpected_console, f"Unerwartete Console-Fehler: {unexpected_console}"
    context.close()
    return {
        "snapshot_version": snapshot.get("version"),
        "journal_entries": len(exported.get("journal", [])),
        "tasks": len(exported.get("tasks", [])),
        "profile": "Tomate",
        "photo_diagnosis": True,
        "video_diagnosis": True,
        "backup_roundtrip": True,
        "offline_reload": True,
    }


def mobile_test(browser: Browser) -> dict[str, Any]:
    context: BrowserContext = browser.new_context(
        viewport={"width": 390, "height": 844},
        device_scale_factor=2,
        is_mobile=True,
        has_touch=True,
        locale="de-DE",
    )
    page = context.new_page()
    _ = mock_diagnosis(page)
    page.goto(BASE_URL, wait_until="networkidle")
    expect(page.get_by_role("heading", name=re.compile("Deine Pflanzen"))).to_be_visible()
    dimensions = page.evaluate(
        """() => ({ width: innerWidth, scrollWidth: document.documentElement.scrollWidth })"""
    )
    assert dimensions["scrollWidth"] <= dimensions["width"] + 2, (
        f"Horizontales Überlaufen: {dimensions}"
    )

    mobile_nav = page.locator(".mobile-nav")
    expect(mobile_nav).to_be_visible()
    mobile_nav.get_by_role("button", name="Journal").click()
    expect(page.get_by_role("heading", name="Pflanzen-Journal")).to_be_visible()
    mobile_nav.get_by_role("button", name="Mehr").click()
    expect(page.get_by_role("heading", name="Einstellungen")).to_be_visible()
    page.get_by_role("button", name=re.compile("Impressum.*Anbieter", re.S)).click()
    imprint = page.get_by_role("dialog", name="Impressum")
    expect(imprint.get_by_text("Salman Marzouka").first).to_be_visible()
    imprint.get_by_role("button", name="Schließen").click()

    page.screenshot(path=str(ARTIFACT_DIR / "mobile-v1.1.png"), full_page=True)
    dimensions_after = page.evaluate(
        """() => ({ width: innerWidth, scrollWidth: document.documentElement.scrollWidth })"""
    )
    assert dimensions_after["scrollWidth"] <= dimensions_after["width"] + 2
    context.close()
    return {
        "viewport": "390x844",
        "horizontal_overflow": False,
        "mobile_navigation": True,
        "legal_modal": True,
    }


def main() -> int:
    ARTIFACT_DIR.mkdir(parents=True, exist_ok=True)
    for fixture in (PHOTO, VIDEO):
        if not fixture.exists():
            raise FileNotFoundError(f"Testdatei fehlt: {fixture}")
    wait_for_server()
    with sync_playwright() as playwright:
        launch_args = {"headless": True}
        if Path(CHROMIUM).exists():
            launch_args["executable_path"] = CHROMIUM
        browser = playwright.chromium.launch(**launch_args)
        try:
            report = {
                "base_url": BASE_URL,
                "desktop": desktop_test(browser),
                "mobile": mobile_test(browser),
            }
        finally:
            browser.close()
    report_path = ARTIFACT_DIR / "browser-smoke-report.json"
    report_path.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(
        "Browser-Smoke-Test erfolgreich: Desktop, Mobil, Pflegeprofil, "
        "Foto-/Videoanalyse, Diagnoseverlauf, Backup und Offline-Modus geprüft."
    )
    print(f"Bericht: {report_path}")
    return 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except Exception as exc:
        print(f"Browser-Smoke-Test fehlgeschlagen: {exc}", file=sys.stderr)
        raise
