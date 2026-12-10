# Wydanie RPC Review Queue — przygotowanie, 10 grudnia 2026

**10 grudnia 2026 — RPC produkcyjnie LIVE VERIFIED, receipt-bound closeout w PR617.**
Właściciel zatwierdził dokładny `6f441b92`. Istniejący applicator zastosował tylko
`20261210055351` między 06:34:54.275 a 06:34:55.328 UTC. Niezależny READ ONLY
potwierdził ledger277, dokładny SHA i nowy MD5, ten sam OID425638 i niezmienione
ACL/owner/invoker/search_path. Bieżąca strona, druga strona, historia, drift oraz
Catalog Health mają identyczny pełny JSON poza as_of. Rzeczywisty Data API200
i loadery aplikacji przechodzą; publiczne strony200 i ochrona admina307/login
pozostają poprawne. Render zalogowanego panelu nie był testowany — brak lokalnej
sesji; nie zmieniono autoryzacji. Liczniki pięciu tabel katalogowych są niezmienne.
Źródło i końcowe CI/merge: [PR617](https://github.com/SupplementScout/supplementscout/pull/617).
Dowody: [release/readback/baseline](production-release-2026-12-10.json) oraz
[oryginalny receipt applicatora](../../evidence/REVIEW-QUEUE-RPC-PRODUCTION-277-CLOSEOUT-2026-12-10.json).

Właściciel niezależnie zmienił Nano→Micro o 06:16:29 UTC; restart potwierdzono
06:16:29.571946. Właściciel zgłaszał 46% I/O Balance i 32% zajętości dysku
w pierwszym odczycie. Aktualnych wartości Dashboard nie uzyskano przez SQL.
Nie resetowano statystyk. Baseline liczników po Micro i przed RPC: 06:25:08,
kontrola bezpośrednio przed apply: 06:34:49.848801. Baseline monitoringu po RPC:
**10 grudnia 06:38:28.748010 UTC**; porównania **11 i 13 grudnia o tej godzinie**,
per wywołanie i workload. Krótkie okno Micro-only i odczyty operatora nie pozwalają
przypisać całej przyszłej poprawy RPC. Nie tworzono harmonogramu monitoringu.
Indeks nadal BLOCKED, nie istnieje w produkcji; commit699be97a nie jest częścią PR.
Poniższy pakiet przygotowania pozostaje historycznym, niezmiennym opisem zgody.

**READY FOR OWNER APPROVAL.** Zgoda dotyczy wyłącznie
przygotowania; nie wykonano apply, push, PR, merge ani deploymentu.
Istniejący `vercel.json` blokuje automatyczne deploymenty obu nowych gałęzi
wydania; wszystkie pozostałe ustawienia i workflow pozostają niezmienione.

Gałąź `release/disk-io-queue-20261210` wychodzi bezpośrednio z bieżącego main
`35f7df4fec4ff596e9b4d03a980f625eec92a424`. Oryginalna gałąź i commit
`63978fa125a2285a21fc3d29d3c9b93cfd7228ad` pozostają bez zmian.

## Zakres i mechanika

Jedyna produkcyjna zmiana: ciało istniejącego
`public.read_automation_review_queue_page_v1(jsonb)`. Zachowano byte-for-byte
zweryfikowaną definicję z 63978fa1; nie zmieniono aplikacji ani approval,
idempotency, replay, ownership, ACL, SECURITY INVOKER, search_path i capability.
Przed CREATE OR REPLACE dodano tylko kontrolę zaufanej tożsamości produkcji,
starego MD5 i metadanych bezpieczeństwa. Rollback ma analogiczny warunek
oczekujący nowego MD5 i przywraca dokładną poprzednią funkcję.

Migracja: `supabase/migrations/20261210055351_narrow_automation_review_queue_page.sql`.
SHA-256 LF: `a62d8bcc2d310602108f3efe791fac9a8b9d7a2617d5c86b231226c745c0cd64`.
Jest jedynym pending PRODUCTION i jest wykluczona ze STAGING. Nie dołącza
trzech wcześniejszych pending staging. Plik utworzył lokalny CLI 2.109.1
przez `migration new`; timeout wyłącznie wysyłki telemetrycznej nie zmienił pliku.

Wdrożenie obsługuje istniejący `apply-selected-migrations.js`: jawny BEGIN,
istniejący advisory lock migracji, weryfikacja ledgeru/haszy, odwinięcie wrappera,
podmiana funkcji i wpis do historii w tej samej transakcji, rollback rehearsal,
receipt oraz wyprowadzony closeout. Nie dodano drugiego executora.

Oczekiwana baza: ledger 276,
`f0ff415da8b40f941200b8fd7475b66415b07f25ec64acc2c742df81134fde67`;
MD5 funkcji `b1e47a6156c681beb001e3db7972d3dc`.
Planowany wynik, nie odczyt produkcyjny: ledger 277,
`ac295e625ac231f733273f45301c91821bbe62a9288ef5a7a1678d065d9fe815`;
MD5 funkcji `3398622942dd3149a49ae076d1e8d9fa`.
Źródłem dokładnych danych jest [manifest](release-manifest.json).

## Preflight — dopiero po zgodzie właściciela

1. Sprawdzić zatwierdzony commit i manifest, świeży main/PR-y oraz produkcyjny
   ledger. PR615 ma niezależne zmiany bindingów migracji; nie wolno ich nadpisać.
   PR616, 576, 532 i 33 nie rozwiązują tego I/O. Każda zmiana bazy wymaga
   ponownej kwalifikacji; nie używać starego tokenu confirm.
2. Istniejącym selektorem sprawdzić zaufany target i pełny mały ledger w READ ONLY:

```powershell
node scripts/supabase-migration-selector.js --environment=PRODUCTION --project-ref=aftboxmrdgyhizicfsfu
```

Korzysta z istniejącego pliku właściciela poza repozytorium; nie wyświetlać
credentials. Wynik ma zawierać dokładnie jeden powyższy pending plik/sha.
To nie jest zgoda na uruchomienie tego polecenia w bieżącym sprincie.

3. Zachować snapshot `../disk-io-observe.sql` i Dashboard. Zapisać jedno bieżące
   odczytanie strony admina, historii i Catalog Health, przez istniejącą autoryzację.
   Nie wykonywać hashy tabel biznesowych. Upewnić się, że nie trwa inne wdrożenie.
4. Wykonać tylko rehearsal tego jednego pliku i zachować PASS_ROLLBACK receipt:

```powershell
node scripts/apply-selected-migrations.js --environment=PRODUCTION --project-ref=aftboxmrdgyhizicfsfu --mode=rehearse
```

Runner używa istniejących kontroli katalogu, postflight i dokładnych zerowych
delt. Nie zmniejszać ich zakresu ani nie zastępować ręcznym wpisem do historii.

## Apply, postflight i rollback — wymagają osobnej zgody

```powershell
node scripts/apply-selected-migrations.js --environment=PRODUCTION --project-ref=aftboxmrdgyhizicfsfu --mode=apply --confirm=a3c024e6dc63c1a8
```

To planowane polecenie, niewykonane. `lock_timeout=5s`, statement timeout 60s;
brak zmiany danych aplikacji. Timeout/niezgodność przed COMMIT wycofuje całość.
Utratę połączenia przy COMMIT traktować jako nieznany wynik: najpierw nowy odczyt
ledgeru i MD5; nie ponawiać apply automatycznie.

Po apply: niezależnie sprawdzić oczekiwany ledger, nowy MD5, niezmieniony OID,
owner/ACL/search_path/volatility/invoker i wyłączony dostęp anon/authenticated.
Sprawdzić bieżącą i historyczną stronę, totals, granicę strony, drift rewizji
i Catalog Health. Zmiana źródła/expiry między odczytami nie jest dowodem regresji:
przy innym revision wynik porównania pozostaje niekonkluzywny.
Nie wykonywać produkcyjnego EXPLAIN ANALYZE ani testowych zapisów.

Utrwalić receipt oraz closeout z istniejącego applicatora w repozytorium:
276→277 i usunięcie wyłącznie skonsumowanego pending. Nie uruchamiać następnej
migracji przed niezależnym potwierdzeniem i receipt-bound closeout.

Rollback: w tej samej zatwierdzonej sesji właściciela wykonać `rollback.sql`
przez `psql -X -v ON_ERROR_STOP=1 -f <plik>` z TLS i połączeniem direct/session.
Plik ma własną transakcję i kontrolę nowego MD5; użycie do innej wersji kończy
się odmową. Potwierdzić stary MD5 i niezmienione metadane. Historia zastosowanej
migracji pozostaje niezmienna; dołączyć receipt rollbacku i odnotować faktyczne
ciało funkcji w istniejącym ledgerze wykonania. Nie usuwać wpisu migracji ani
nie używać `migration repair`, aby ukryć rollback.

## Korzyść, ryzyko, pomiary i kolejność

Przenoszenie JSON dopiero po wyborze strony dało lokalnie 80% mniej temp writes
i 43% krótszy czas na PostgreSQL17.6. To ponownie użyty dowód z 63978fa1,
nie obietnica procentu produkcyjnego. Ryzykiem jest podmiana współdzielonego
czytnika; pełna zgodność JSON i testy guard/rollback ograniczają to ryzyko.

Najpierw ten RPC. Indeks ma osobny pakiet na gałęzi
`release/disk-io-index-20261210` i pozostaje BLOCKED przy nieznanym Disk I/O Balance.
Nie wdrażać go podczas 72-godzinnego okna pomiarowego RPC. Po pierwszym wydaniu
drugi pakiet trzeba oprzeć o faktyczny nowy ledger/receipt — obu wariantów
przygotowanych niezależnie od 276 nie wolno zastosować kolejno bez closeout.
Plan pomiarów: [B0, 24h i 72h](../disk-io-measurements.md).

Kontrole po rozdzieleniu: quick **1647 PASS**, full **4680 PASS** z buildem,
selector **72 PASS**, PostgreSQL17.6 guard/parity/rollback **3/3 PASS**,
SQL pomiarowy **1/1 PASS**, Guardian/inwentarz PASS. Zachowano trzy wcześniejsze
archiwalne pominięcia i pięć wcześniejszych ostrzeżeń lint repozytorium.
Nie powtarzano benchmarków: definicja funkcji jest identyczna z 63978fa1.

Do zgody: dokładny commit tej gałęzi, powyższy SHA, wyłącznie jedna migracja,
rehearsal/apply, niezależny odczyt i warunkowy rollback. Push/PR/merge i ewentualne
wydanie aplikacji wymagają odrębnej zgody; sam ten RPC nie wymaga nowego buildu
ani uruchamiania workflow sprzedawcy.

```text
PRODUCTION WRITES: 0
PRODUCTION DDL: 0
ADDITIONAL INFRASTRUCTURE COST: 0
```
