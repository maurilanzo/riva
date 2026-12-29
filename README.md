# Riva

Riva permette di guardare un video nel browser e salvarlo in formato MP4 per vederlo offline. Accetta link HTTPS a video MP4 e playlist HLS. Usa Riva solo per contenuti che hai il diritto di scaricare.

## Avvio sul Mac

Servono Git, Python 3 e un browser aggiornato. Se hai già la cartella `riva`, apri il Terminale in quella cartella ed esegui solo l’ultimo comando.

```sh
git clone https://github.com/maurilanzo/riva.git
cd riva
python3 -m http.server 8765 --bind 127.0.0.1
```

Apri [Riva](http://127.0.0.1:8765/) nel browser. Lascia il Terminale aperto durante l’uso e premi **Ctrl+C** per arrestare il server. Per riavviarlo basta ripetere l’ultimo comando dalla cartella del progetto.

## Come scegliere il video

| Cosa hai a disposizione | Da dove iniziare |
| --- | --- |
| Un link diretto a un MP4 o a una playlist HLS | In Riva scegli **Da link** e premi **Incolla**. |
| Il titolo e un catalogo compatibile | In **Cerca video** inserisci l’indirizzo del sito in **Sorgente**, scrivi il titolo, premi **Cerca** e seleziona la locandina. |
| La pagina di un film o del player | Apri [Riva Link](http://127.0.0.1:8765/playlist/) e segui i passaggi qui sotto. |

### Dalla pagina del film al link del video

Riva Link riconosce le pagine di StreamingCommunity con percorsi come `/it/watch/123` o `/titles/123-titolo/watching` e i player su `vixcloud.cc` e `v.vidxgo.co`. Per VidXGo il supporto è sperimentale e richiede un link HTTPS MP4 o M3U8 esposto dal video oppure un player VixCloud incorporato. La compatibilità dipende dalla struttura delle pagine e dalle richieste consentite dal sito.

1. Incolla l’indirizzo della pagina in **Riva Link** e premi **Trova link**.
2. Se compare **Copia link del video**, premilo e torna in Riva su **Da link → Incolla**.
3. Se compare solo **Copia link del player**, hai ancora l’indirizzo della pagina di riproduzione. Premi **Apri il player** e usa il preferito descritto sotto.

#### Configurare il preferito Riva Link

Basta farlo una volta per browser. Il preferito esegue [questo codice JavaScript](playlist/preferito.txt) nella scheda in cui lo selezioni.

1. Apri [Riva Link](http://127.0.0.1:8765/playlist/) e salva la pagina nei preferiti con il nome **Riva Link**.
2. Espandi **Configura il preferito Riva** e premi **Copia codice del preferito**.
3. Modifica il preferito appena creato. Sostituisci tutto l’indirizzo con il codice copiato, incluso il prefisso `javascript:`, e salva.

Per controllare la versione, copia l’indirizzo del preferito salvato e incollalo in **Verifica il preferito salvato**. Riva confronta localmente il testo senza eseguirlo. Se è diverso, ripeti i passaggi 2 e 3.

#### Usare il preferito

1. Sulle pagine `/titles/…/watching` avvia prima il video. Il preferito cerca un player compatibile incorporato e segnala se non lo trova. Sulla pagina del film seleziona **Riva Link** dai preferiti per aprire il player. Se sei già sul player, passa al punto 2.
2. Avvia la riproduzione e seleziona **Riva Link** nel player per copiare il link del video. Se appare una finestra con il link, copialo manualmente.
3. Torna in [Riva](http://127.0.0.1:8765/) e scegli **Da link → Incolla**.

## Preparare il download

1. Inserisci un **Nome del file** oppure lascia il campo vuoto per usare il titolo o il nome ricavato dal link.
2. Premi **Analizza** per leggere risoluzioni e lingue disponibili. Scegli la qualità, la lingua audio e, se presente, una traccia di sottotitoli. Se salti questo passaggio, Riva usa le tracce principali. **Guarda** riproduce direttamente la sorgente e può usare tracce diverse.
3. Controlla la stima dello spazio, quando disponibile. Si basa sui dati della sorgente e può differire dalla dimensione finale. Durante la creazione dell’MP4 possono coesistere segmenti e file completo.
4. Per controllare le tracce scelte, premi **Prova 12 secondi**. Il campione è temporaneo e viene sostituito al download successivo.
5. Premi **Scarica MP4**. Riva controlla il contenitore, la presenza del video e, se hai scelto le tracce, la durata disponibile e l’audio richiesto. Non verifica ogni fotogramma.
6. Quando compare **Pronto**, il video completo è nella **Libreria locale**. Premi **Salva MP4** per esportarlo tra i tuoi file. **Chiudi anteprima** lascia il video in libreria.

## Coda, pausa e ripresa

Per preparare più video, seleziona il primo, imposta nome e tracce e premi **Aggiungi alla coda**. Ripeti per ogni video, poi premi **Avvia coda**. Riva li elabora uno alla volta. Usa le frecce per riordinare i video in attesa e **×** per rimuoverli. La stima dello spazio riguarda la quota del browser e può differire dallo spazio libero sul dispositivo.

Lascia aperta la scheda durante il download. **Pausa** conserva i segmenti. Per continuare, riapri Riva nello stesso browser e profilo, allo stesso indirizzo, e premi **Riprendi**. **Annulla** elimina il lavoro corrente dopo la conferma. Per proseguire con i video rimasti premi **Avvia coda**.

Gli errori temporanei di rete comportano fino a cinque nuovi tentativi per richiesta. In caso di errore persistente, la coda si ferma sul video interessato. I link possono scadere durante l’attesa.

## Sottotitoli

- Per un video HLS, premi **Analizza**. Se il manifest dichiara sottotitoli, seleziona la traccia desiderata prima del download completo. La prova breve verifica solo audio e video.
- Riva legge WebVTT diretto e playlist finite di segmenti WebVTT accessibili. Non estrae tracce incorporate negli MP4. Playlist cifrate, con discontinuità o segmenti complessi non sono supportate. Se la traccia non è disponibile, il video rimane in libreria.
- Dal lettore della libreria puoi caricare un file VTT o SRT in UTF-8 fino a 8 MB. Premi **Conserva in libreria** per riutilizzarlo offline oppure **Salva VTT** per esportarlo. Puoi conservare una traccia per video. I sottotitoli restano separati dall’MP4.

## Libreria e uso offline

- Dopo il primo avvio, attendi **Libreria disponibile offline**. Puoi riaprire lo stesso indirizzo senza rete per vedere i video completi. Ricerca e nuovi download richiedono la rete.
- Se il browser offre l’installazione dell’app, puoi aggiungere Riva al dispositivo dal suo menu. L’indirizzo locale sul Mac funziona solo sul Mac stesso.
- Seleziona **Libreria**, filtra per titolo e premi l’anteprima del video. Riva ricorda la posizione ogni dieci secondi durante la visione, in pausa e alla chiusura del lettore.
- In **Preferenze di archiviazione** puoi attivare la cronologia dell’ultima visione e la pulizia delle prove di almeno 24 ore al successivo avvio. Entrambe sono disattivate inizialmente. Disattivare la cronologia rimuove le date e conserva le posizioni.
- Il browser conserva localmente video, impostazioni, link in coda e dati dell’ultimo download, incluso il suo indirizzo. **Elimina** rimuove la copia in libreria. Le copie esportate rimangono tra i tuoi file.
- Il browser può liberare spazio cancellando dati locali. Esporta i video che vuoi conservare prima di cancellare i dati del sito o cambiare profilo, indirizzo o porta.

Per aggiornare l’interfaccia, riavvia il server con la nuova versione, apri Riva e, quando appare l’avviso di aggiornamento, chiudi tutte le schede di Riva e riapri l’app.

## Problemi comuni

| Problema | Cosa fare |
| --- | --- |
| Riva non può leggere il catalogo | Verifica la sorgente. Se il sito blocca la ricerca, usa **Da link** con un indirizzo video accessibile. |
| Il preferito apre Riva invece del player | Controlla che l’indirizzo del preferito inizi con `javascript:` e contenga tutto il codice. |
| Il pulsante Incolla non funziona | Seleziona il campo e incolla manualmente con **⌘V** sul Mac. |
| Download aperto in un’altra scheda | Torna alla scheda in cui hai iniziato il download. |
| Spazio esaurito | Libera spazio sul dispositivo e premi **Riprendi**. |
| Scrittura locale non disponibile | Apri Riva tramite il server locale indicato sopra e prova un browser aggiornato che supporti la scrittura nell’archivio privato del browser. |
| Video non disponibile o errore HTTP | Controlla che la sorgente sia ancora accessibile. Se il link è scaduto, procurati un link valido prima di annullare il vecchio download e ricominciare. |

## Test per chi sviluppa

L’app funziona senza installare pacchetti. Per i test unitari usa Node.js recente con `node --test tests/*.test.mjs`.

Per il test completo servono Chrome, Playwright per Node.js, FFmpeg e FFprobe. Esegui `node tests/browser.cjs`. Puoi usare `RIVA_BROWSER=webkit node tests/browser.cjs` o `RIVA_BROWSER=firefox node tests/browser.cjs` con i rispettivi browser di Playwright installati.

Il test crea un profilo temporaneo, avvia un server locale su una porta libera e genera video sintetici. Verifica audio, HLS, sottotitoli, coda e gestione degli errori. Spegne il server prima di riaprire la libreria per verificare l’uso offline. Non usa un catalogo esterno.

Quando modifichi i file dell’interfaccia, aggiorna la versione della cache in `sw.js` e includi eventuali nuovi moduli nell’elenco delle risorse offline.
