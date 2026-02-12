import hashlib
import requests
import os
import sys
from urllib.parse import urlencode
import xml.etree.ElementTree as ET
from dotenv import load_dotenv

# 1. Ładowanie konfiguracji
load_dotenv()
BBB_URL = (os.getenv("BBB_URL") or "").strip()
BBB_SECRET = (os.getenv("BBB_SECRET") or "").strip()

if not BBB_URL or not BBB_SECRET:
    print("BŁĄD: Brak zmiennych w pliku .env")
    sys.exit(1)

# Przygotowanie Base URL
base_url = BBB_URL.rstrip('/')
if not base_url.endswith("api"):
    base_url += "/api"


def get_meetings():
    """Pobiera listę wszystkich aktywnych spotkań"""
    method = "getMeetings"
    checksum = hashlib.sha1((method + BBB_SECRET).encode('utf-8')).hexdigest()
    url = f"{base_url}/{method}?checksum={checksum}"

    print(f"\nPOBIERAM LISTĘ SPOTKAŃ...")
    try:
        response = requests.get(url)
        root = ET.fromstring(response.text)

        if root.find("returncode").text == "SUCCESS":
            meetings = root.find("meetings").findall("meeting")
            if not meetings:
                print("Brak aktywnych spotkań na serwerze.")
            else:
                print(f" Znaleziono aktywnych spotkań: {len(meetings)}")
                for m in meetings:
                    m_id = m.find("meetingID").text
                    m_name = m.find("meetingName").text
                    participant_count = m.find("participantCount").text
                    print(f"   - ID: '{m_id}' | Nazwa: '{m_name}' | Osób: {participant_count}")
        else:
            print("Błąd API:", response.text)
    except Exception as e:
        print(f"Błąd połączenia: {e}")


def check_meeting_status(meeting_id):
    """Sprawdza szczegóły konkretnego pokoju"""
    method = "getMeetingInfo"
    params = urlencode({"meetingID": meeting_id, "password": "mp"})  # Hasło moderatora (mp) jest wymagane do info!
    checksum = hashlib.sha1((method + params + BBB_SECRET).encode('utf-8')).hexdigest()
    url = f"{base_url}/{method}?{params}&checksum={checksum}"

    print(f"\nSPRAWDZAM STATUS POKOJU: '{meeting_id}'...")
    try:
        response = requests.get(url)
        root = ET.fromstring(response.text)

        if root.find("returncode").text == "SUCCESS":
            is_running = root.find("running").text
            p_count = root.find("participantCount").text
            print(f"Pokój istnieje.")
            print(f"Status Running: {is_running}")
            print(f"Liczba osób: {p_count}")
        else:
            # Jeśli returncode == FAILED i messageKey == notFound, to znaczy że pokój już wygasł
            msg_key = root.find("messageKey").text if root.find("messageKey") is not None else "Błąd"
            if msg_key == "notFound":
                print(f"Pokój '{meeting_id}' NIE ISTNIEJE (został zamknięty lub wygasł).")
            else:
                print(f"Inny błąd: {response.text}")

    except Exception as e:
        print(f"Błąd: {e}")


if __name__ == "__main__":
    # 1. Najpierw wyświetl wszystkie
    get_meetings()

    # 2. Sprawdź konkretnie ten nasz testowy
    check_meeting_status("test-docker")