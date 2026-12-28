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

Riva Link riconosce le pagine di StreamingCommunity con percorsi come `/it/watch/123` e il player di VixCloud su `vixcloud.cc`. La compatibilità dipende dalla struttura delle pagine e dalle richieste consentite dal sito.

1. Incolla l’indirizzo della pagina in **Riva Link** e premi **Trova link**.
2. Se compare **Copia link del video**, premilo e torna in Riva su **Da link → Incolla**.
3. Se compare solo **Copia link del player**, hai ancora l’indirizzo della pagina di riproduzione. Premi **Apri il player** e usa il preferito descritto sotto.

#### Configurare il preferito Riva Link

Basta farlo una volta per browser. Il preferito esegue [questo codice JavaScript](playlist/preferito.txt) nella scheda in cui lo selezioni.

1. Apri [Riva Link](http://127.0.0.1:8765/playlist/) e salva la pagina nei preferiti con il nome **Riva Link**.
2. Espandi **Configura il preferito Riva** e premi **Copia codice del preferito**.
3. Modifica il preferito appena creato. Sostituisci tutto l’indirizzo con il codice copiato, incluso il prefisso `javascript:`, e salva.

Se il codice del preferito cambia in una nuova versione di Riva, ripeti i passaggi 2 e 3 per aggiornarlo.

#### Usare il preferito

1. Sulla pagina del film seleziona **Riva Link** dai preferiti per aprire il player. Se sei già sul player VixCloud, passa al punto 2.
2. Avvia la riproduzione e seleziona **Riva Link** nel player per copiare il link del video. Se appare una finestra con il link, copialo manualmente.
3. Torna in [Riva](http://127.0.0.1:8765/) e scegli **Da link → Incolla**.

## Salvare il file MP4

1. Premi **Guarda** per controllare il video oppure **Prova 12 secondi** per verificare anche la conversione.
2. Premi **Scarica MP4**. Se hai fatto la prova, conferma la sostituzione del breve video temporaneo per avviare il download completo.
3. Quando compare **Pronto**, premi **Salva MP4** per esportare il file. Il nome proposto è `Riva.mp4`.
4. Verifica che il file salvato si apra. A quel punto puoi premere **Elimina copia temporanea** per liberare spazio nel browser.

**Scarica MP4** prepara una copia temporanea nel browser. **Salva MP4** è il passaggio che la salva tra i tuoi file.

### Interrompere e riprendere

Riva gestisce un download alla volta. **Pausa** conserva i segmenti già scaricati. Per continuare, riapri Riva nello stesso browser e profilo, allo stesso indirizzo, e premi **Riprendi**. **Annulla** elimina il lavoro in corso dopo la conferma.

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
