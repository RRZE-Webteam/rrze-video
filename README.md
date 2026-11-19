# RRZE-Video

Plugin zum Embedding von Videos auf FAU-Websites

## Download 

GitHub-Repo: https://github.com/RRZE-Webteam/rrze-video


## Autor 
RRZE-Webteam , http://www.rrze.fau.de

## Copyright

GNU General Public License (GPL) Version 3


## Zweck 

Mit dem RRZE-Video-Plugin kann man sowohl Videos aus dem FAU Videoportal, YouTube und Vimeo in eine Wordpress Website einbinden.
Videos lassen sich als Block, Shortcode und Widget einbinden. Das Plugin benötigt WordPress ab 6.6 und PHP ab 7.4.


## Credits

FAU-Videos und Audio verwenden lokal mitgelieferte Web Components von [Video.js 10](https://videojs.org/). Der Editor verwendet dieselbe Wiedergabe wie das Frontend. YouTube, Vimeo, ARD und BR verwenden ihre jeweiligen Einbettungen.

## Dokumentation

Eine vollständige Dokumentation mit vielen Anwendungsbeispielen findet sich auf der Seite: 
https://www.wordpress.rrze.fau.de/plugins/fau-und-rrze-plugins/rrze-video

## Shortcode

Der Shortcode 

```
[fauvideo]
```

wird verwendet um Videos in Inhaltsbereichen  anzuzeigen.

### Parameter 

Der Shortcode verfügt über folgende Parameter:

Einer der folgenden Parameter ist zwingend anzugeben:

* url=""
    Angabe einer URL zu dem Video bei einem unterstützten Videoprovider.
   
* id=""
    Angabe einer Id eines Eintrags in der Videothek. Die Videothek kann genutzt 
    werden um die URLs zu Videos zu speichern und in Kategorien zu gruppieren. 
* rand=""
    Angabe der Kategorieslug von Einträgen in der Videothek. Wenn in der Kategorie 
    mehrere Videos enthalten sind, wird per Zufall ein Video aus dieser genommen.

Folgender Parameter ist optional und beeinflussen die Ausgabe zusätzlicher Daten:

* show=""
   Dieser Parameter kann folgende Anzeigeioptionen haben:
   - title
        Anzeige des Titels oberhalb des Videos
   - link
        Anzeige des Links zur Originalquelle bei dem verweneten Videoprovider
   - desc
        Anzeige des Videobeschreibung, falls vorhanden
   - meta
        Anzeige weitere Metadaten zum Video, wie dem Autor, dem Provider und weitere Videoformat
   - info
        Anzeige von link, desc und meta.


Für FAU-Medien begrenzen `clipstart` und `clipend` die Wiedergabe auf einen Ausschnitt in Quellsekunden. Mit `loop="1"` wird der Ausschnitt wiederholt. Ein fehlendes Clipende oder der Wert 0 steht für das Medienende.

```
[fauvideo url="https://www.fau.tv/clip/id/65085" clipstart="10" clipend="20" loop="1"]
```

## Unterstützte Video-Provider

### Über oEmbed (mit der Ausgabe von Metadaten)
- FAU.tv (https://www.fau.tv) - as Videoportal der Friedrich-Alexander-Universität Erlangen-Nürnberg (FAU)
- YouTube
- Vimeo

### Über IFrames, ohne Ausgabe von zusätzlichen Metadaten.
- ARD Mediathek
- BR Mediathek


## Beispielaufrufe als Shortcode

* Anzeige eines Videos aus dem Videoportal der FAU

```
[fauvideo url="https://www.video.uni-erlangen.de/webplayer/id/36475"]
```


* Anzeige eines Videos aus YouTube

```
[fauvideo url="https://www.youtube.com/watch?v=3dMLwu8V3tI"]
```


* Anzeige eines Videos aus Vimeo

```
[fauvideo url="https://vimeo.com/335918196"]
```


