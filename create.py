import hashlib
import requests
import os
import sys
from urllib.parse import urlencode
from dotenv import load_dotenv

# 1. Ładowanie zmiennych
load_dotenv()

# Używamy .strip(), aby usunąć przypadkowe spacje z końca linii w pliku .env
BBB_URL = (os.getenv("BBB_URL") or "").strip()
BBB_SECRET = (os.getenv("BBB_SECRET") or "").strip()

if not BBB_URL or not BBB_SECRET:
    print("❌ BŁĄD: Upewnij się, że masz plik .env z BBB_URL i BBB_SECRET")
    sys.exit(1)


def create_meeting():
    # Dane spotkania
    params_dict = {
        "name": "Test Docker Room",  # Spacje zostaną poprawnie zakodowane
        "meetingID": "test-docker",
        "attendeePW": "ap",
        "moderatorPW": "mp",
        "lockSettingsDisableCam": "false",
        "lockSettingsDisableMic": "false",
        "muteOnStart": "false",
        "record": "false"  # Opcjonalnie, warto dodać
    }

    # 2. Kodowanie parametrów (zamiana spacji na + lub %20)
    # To kluczowe - musimy hashować DOKŁADNIE to samo, co wyślemy w URL
    query_string = urlencode(params_dict)

    # 3. Generowanie Checksum
    payload = "create" + query_string + BBB_SECRET
    checksum = hashlib.sha1(payload.encode('utf-8')).hexdigest()

    # 4. Budowa URL
    # Zabezpieczenie przed brakiem slashy i podwójnymi slashami
    base_url = BBB_URL.rstrip('/')
    if not base_url.endswith("api"):
        base_url += "/api"

    final_url = f"{base_url}/create?{query_string}&checksum={checksum}"

    print(f"📡 Wysyłam żądanie do: {base_url}...")
    # print(f"DEBUG URL: {final_url}") # Odkomentuj, jeśli nadal nie działa

    try:
        response = requests.get(final_url)

        if response.status_code == 200:
            if "<returncode>SUCCESS</returncode>" in response.text:
                print(f"\nSUKCES! Pokój 'test-docker' utworzony.")
                print(f"   Hasło uczestnika: ap")
            else:
                print(f"\n❌ Błąd API BigBlueButton (Logic):")
                print(response.text)
                print("\nWSKAZÓWKA: Sprawdź czy BBB_SECRET w pliku .env jest IDENTYCZNY")
                print("jak wynik komendy 'bbb-conf --secret' na serwerze.")
        else:
            print(f"\n❌ Błąd HTTP: {response.status_code}")

    except Exception as e:
        print(f"\n❌ Wyjątek połączenia: {e}")


if __name__ == "__main__":
    create_meeting()