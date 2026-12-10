# Pomiary bez nowego monitoringu

Używać wyłącznie istniejącego Dashboard i `disk-io-observe.sql`. Skrypt ma
BEGIN READ ONLY, timeout 5s i czyta małe widoki statystyczne; nie skanuje danych
biznesowych, nie resetuje liczników, nie wykonuje EXPLAIN ANALYZE.
Nie uruchamiano go na produkcji w tym przygotowaniu. Test PostgreSQL17.6
potwierdził wykonanie oraz niezmieniony stats_reset.

## Okna operatora, bez tworzenia harmonogramu

- B0: zachować snapshot przed 24-godzinnym okresem bazowym. Można użyć istniejącego
  wcześniejszego snapshotu tylko przy zgodnych resetach i tożsamościach liczników.
- B1=B0+24h: snapshot bazowy; jeśli właściciel zatwierdzi wydanie, to T0 jest
  momentem COMMIT RPC albo końcem builda i niezależnego readback indeksu.
  Gdy B1 i T0 się różnią, zachować także osobny T0 i jego dokładny czas.
- T0+24h i T0+72h: po jednym snapshotcie. Porównywać oddzielnie T0→24h,
  T0→72h oraz 24h→72h, z bazowym 24h i normalizacją per wywołanie.
- Oddzielny baseline/T0 dla drugiego wydania. Nie zmieniać obu obiektów
  w jednym oknie i nie mieszać jednorazowego I/O budowy z normalnym ruchem.

Są to ręczne punkty pomiarowe, bez cron, automations ani dodatkowych usług.
Sam kumulatywny odczyt z 05:25 lub 05:47 nie odtwarza poprzednich 24 godzin.

## Obliczenia i kryteria interpretacji

Zachować osobno klucz `(dbid,userid,queryid)`, stats_reset obu widoków oraz
`pg_stat_statements_info.dealloc`. Dla każdej pary snapshotów i dodatniej Δcalls:

```text
ms/call = Δtotal_exec_time / Δcalls
read blocks/call = Δshared_blks_read / Δcalls
buffer accesses/call = (Δshared_blks_read + Δshared_blks_hit) / Δcalls
temp read/write bytes/call = Δtemp_blks_read/written * block_size / Δcalls
```

Śledzone query ID: `-5618593397542410422`, `5279357640702285466` (metadane importu)
i `1304884893573281302` (istniejące wywołanie kolejki PostgREST).
Jeśli pojawi się nowy query ID, powiązać go raz ze znormalizowanym tekstem
w istniejącym pg_stat_statements, zamiast uznawać brak starego ID za zero kosztu.
Zmiana resetu, brak wpisu, spadek counters, eviction/reallocation, inny userid
lub brak calls = brak porównywalnego wyniku, nie PASS. Nie resetować statystyk,
nie zmieniać track_io_timing; zero timing przy wyłączonym zbieraniu nie oznacza
braku odczytów. Nie traktować globalnego DB/WAL/temp I/O jako kosztu tylko RPC.

Z Dashboard zachować w tych samych oknach: sampled minimum/wykres Disk I/O
Balance, IOPS i throughput z limitami bieżącego compute/dysku, wolne miejsce,
WAL/lag oraz godziny alertów UTC. Średnia balance może ukrywać wyczerpanie:
[Supabase](https://supabase.com/docs/guides/platform/compute-and-disk).
Zanotować normalny wolumen/rodzaj wywołań admina i istniejących uruchomień
sprzedawców, zmiany liczności historii i inne wydania. Nie uruchamiać workflow
tylko po to, żeby zwiększyć próbę.

RPC: oczekiwany spadek temp bytes/call przy zgodnym wyniku i bez regresji błędów.
Indeks: oczekiwany spadek read/buffer blocks/call i prawidłowy plan/stan indeksu;
nie wymagać, by każdy sprzedawca używał indeksu. Raportować rzeczywistą zmianę,
liczbę wywołań i niepewność; procenty 80/43/72 są wyłącznie dowodem lokalnym.
Przy zerowej/małej próbie przedłużyć odczyt istniejącego ruchu, nie ogłaszać PASS.
