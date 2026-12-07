# Источники исторических данных и реестр лицензий (`SOURCES_AND_LICENSES.md`)

## 1. Источники стартовых карточек «Машины эпох»
Все стартовые карточки (1900, 1950, 1980, 2000, 2001 гг.) сопровождаются библиографическими ссылками и статусом `confirmed_by_source`:
- **1900:** Planck M., *Verhandlungen der Deutschen Physikalischen Gesellschaft* (1900); RATP Archives / *Exposition Universelle de 1900*; *Reichsgesetzblatt* 1896 (BGB, вступление в силу 01.01.1900); Hughes T.P., *Networks of Power* (1983).
- **1950:** Turing A.M., *Computing Machinery and Intelligence*, Mind Vol. 59 No. 236 (Oct 1950); Morton D., *Off the Record* (2000); British Film Institute (*Rashomon*, 1950).
- **1980:** IEC 60908 / Philips–Sony Compact Disc Digital Audio System Specification (1980); Ceruzzi P.E., *A History of Modern Computing* (MIT Press, 2003).
- **2000:** NASA / Роскосмос Expedition 1 Mission Summary (2 Nov 2000); Nature / NIH NHGRI Press Archive (26 June 2000); Sterne J., *MP3: The Meaning of a Format* (2012); NASDAQ Historical Data (March 2000); Росстат, *Российский статистический ежегодник* (2001 — агрегированный контекст; локальные параметры в «Живом городе» явно помечены как модельные); US Public Law 106-229 (E-SIGN Act, 2000) и Directive 2000/31/EC; UN GA Resolution A/RES/55/2 (8 Sep 2000).
- **2001:** Sanger L., *The Early History of Nupedia and Wikipedia*; Apple Press Release Archive (23 Oct 2001); Studio Ghibli / Academy Awards Archive; WTO Accession Protocol WT/L/432 (11 Dec 2001).

Материалы «Атласа мысли»: Adam Smith (*Wealth of Nations*, 1776, Book I, Ch. IV), Carl Menger (*Grundsätze der Volkswirtschaftslehre*, 1871), переписка Паскаля и Ферма (1654), А. Н. Колмогоров (*Основные понятия теории вероятностей*, 1933).

## 2. Лицензии программных компонентов (BOM)
| Компонент | Версия | Лицензия | Назначение |
|---|---|---|---|
| React / ReactDOM | ^18.3.1 | MIT | UI-интерфейс и реактивное состояние |
| TypeScript | ^5.7.3 | Apache-2.0 | Строгая статическая типизация |
| Vite | 7.3.8 (dev) | MIT | Сборка клиентского бандла |
| Electron | 45.4.1 | MIT | Настольная оболочка Windows x64 |
| electron-builder | 26.18.0 | MIT | Сборка установщика NSIS и portable `.exe` |
| fflate | ^0.8.2 | MIT | Быстрая и безопасная работа с ZIP-контейнером `.worldlab` |
| lucide-react | ^0.475.0 | ISC | Векторные иконки интерфейса |
| Vitest | 5.1.1 | MIT | Автоматическое тестирование |
| csv-parse | 7.0.3 | MIT | Импорт CSV с экранированием и многострочными полями |
| Ajv / ts-json-schema-generator | см. package-lock.json | MIT | Генерация проверок формата мира при сборке |
| Node.js built-in `node:sqlite` | (runtime) | MIT | Локальное хранилище SQLite |

Все собственные графики, SVG-карты, изометрические схемы и тексты созданы специально для проекта под лицензией MIT (`LICENSE.txt`). Сторонние несвободные медиафайлы в поставку не включены.
