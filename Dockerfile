# Używamy oficjalnego obrazu Playwright (wersja pasująca do node)
FROM mcr.microsoft.com/playwright:v1.50.0-noble

# Ustawiamy roota, aby uniknąć problemów z uprawnieniami w kontenerze
USER root

WORKDIR /app

# Inicjalizacja package.json i instalacja Playwright
# Instalujemy dokładnie tę wersję co w obrazie, aby uniknąć pobierania przeglądarek od nowa
RUN npm init -y && \
    npm install playwright@1.50.0

# Kopiujemy skrypt bota
COPY bot.js .

# Domyślna komenda
CMD ["node", "bot.js"]