# Museum Drawer

A static, accessible cabinet of real GBIF occurrence records around Langley, Edmonton, Winnipeg, Toronto, Montréal and Halifax. Historic preserved specimens sit beside modern records, with enough provenance to examine how collecting and digitization shape the view.

<!-- coolcode:guide -->
Choose Langley, Edmonton, Winnipeg, Toronto, Montréal or Halifax, then compare historic preserved specimens (1700–1999) with modern records (2000 onward). Up to 300 records per time band are retained; these capped API-order samples are not representative surveys. Filter by taxon, source, licence or coordinate quality, inspect an attributed record card, and export the selection. The coarse map and decade chart show only the selected capture’s retained records, not every GBIF match or a population trend.

Choose Nature library to search the Biodiversity Heritage Library by title, author, subject and year. Open a local specimen and follow its name to find digitized pages. A page mention alone cannot establish a local sighting.

Choose Species names and try Felis concolor to see its link to Puma concolor. Open Branta canadensis to find the English and French names, then choose a city to inspect GBIF records with the same scientific name and kingdom. Search live sends your query to Catalogue of Life through ChecklistBank. A matching name alone cannot confirm a specimen’s identification.
<!-- /coolcode:guide -->

## What is included

| Region | Latitude | Longitude |
| --- | --- | --- |
| Langley | 49.02–49.20° N | 122.80–122.52° W |
| Halifax | 44.56–44.74° N | 63.70–63.45° W |
| Edmonton | 53.45–53.63° N | 113.64–113.36° W |
| Winnipeg | 49.80–49.98° N | 97.28–97.00° W |
| Toronto | 43.57–43.75° N | 79.53–79.25° W |
| Montréal | 45.43–45.61° N | 73.71–73.43° W |

Earlier captures retain their original regions. Each rectangle covers part of a city and its surroundings. `country=CA` and `hasCoordinate=true` limit records to Canada and public interpreted coordinates. No credentials are required. Queries cover all kingdoms.

- Historic means `basisOfRecord=PRESERVED_SPECIMEN`, year 1700–1999. Three time bands: 1700–1899, 1900–1949, 1950–1999.
- Modern means any basis of record from 2000 through the collection year. Three time bands: 2000–2009, 2010–2019, 2020 through collection year.
- Each time band requests at most three pages of 100 records in GBIF’s default order. Maximum 900 retained records per region/era, 10,800 total for six regions. Unused capacity is not redistributed. This prevents a large recent dataset from entirely excluding older eras, but **does not make the sample representative**.
- Each cohort has a separate full-query count and each time band retains its count, query URL, fetched-page URLs, stable-count flag, completeness flag and duplicate count. Counts can change while pages are collected. Duplicate GBIF IDs are removed; records may still represent duplicate underlying observations in different datasets.
- The official baseline uses the time bands above. Unpublished development captures are excluded; future scheduled captures retain this documented collection method. A method change must be identified explicitly and must not be interpreted as ecological or source-record change.

Every chart, map, source proportion, card and CSV uses the filtered retained sample. Full matching counts are labelled separately. Different record types, collector effort, geographic access, taxonomic interests, repeated visits, source ordering and digitization all affect the comparison. A missing species or decade is not evidence of absence. Name counts are distinct interpreted taxon strings, not a validated species inventory. The modern cohort includes specimens as well as human and machine observations and other record types.

## Coordinates, quality and rights

The collector keeps only a 0.02° rounded grid centre (roughly 1–2 km); it does not archive original latitude/longitude, verbatim localities, or private locations. A nonempty GBIF `informationWithheld` or `dataGeneralizations` field suppresses the map point entirely. Maps are offline coordinate plots with a labelled city reference point and coordinate axes; no remote map tiles are requested. Generalization can shift a point slightly outside a query edge. Source coordinate uncertainty is retained separately and is not the uncertainty of the rounded map grid.

The spatial-quality control excludes the explicitly listed coordinate flags in `scripts/collect.py`. It does not exclude every GBIF flag, and no-flags does not imply complete accuracy. The ≤1 km control additionally requires reported nonnegative uncertainty of at most 1,000 metres, excluding unknown values. All record flags are visible on the record card.

Each record carries its source dataset ID and link, GBIF occurrence link, data licence and catalogue metadata. The snapshot also preserves dataset titles, publisher registry IDs and GBIF-provided citation text. CC0, CC BY and CC BY-NC data are differentiated. Respect the licence shown for each source, including noncommercial restrictions where applicable. CSV contains source attribution and licence fields but deliberately omits coordinates. CSV cells are quoted and spreadsheet formula prefixes are neutralized.

Software is MIT licensed; this does not relicense GBIF-mediated data. Reuse the data under each source’s stated terms. Follow original GBIF dataset links for full citation and download provenance; this small search-API capture is not a GBIF DOI-bearing occurrence download.

## Dates and retention

- `event_date` / year: when the organism was recorded or collected.
- `captured_at`: when this collection began. A refresh is not a simultaneous transaction across all GBIF pages.
- `built_at`: when the static site was assembled; this never substitutes for source capture dates.

Every successful collection produces an immutable `data/snapshots/<UTC timestamp>-<sha256 prefix>.json`, even if records repeat. `data/history.json` carries SHA-256 checksums and dates. The build validates all retained captures and checksums and confirms that the current capture is archived. Snapshots contain normalized public fields, not full raw API responses. `data/index.json` is a small freshness/coverage endpoint for the hub. The archive selector opens the retained JSON captures locally. Git also preserves every committed snapshot; neither collector nor build deletes old captures.

Refresh is scheduled monthly on the 5th at **09:43 UTC**. A manual workflow run can request refresh. Main-branch pushes also collect when the saved dataset is missing or the configured regions change. Collection and validation must succeed before current data changes are committed and a deployment proceeds; failure preserves the last successful deployment. GitHub may suspend schedules on inactive public repositories after 60 days. Older source records may disappear, be corrected or shift API position; capture differences are not ecological change.

## Nature library

[Search the catalogue](https://coolcode.ca/museumdrawer/library/) by combining whole words from titles, authors and subject headings. Search ignores accents and words under two characters. Blank terms browse all titles. Choose a date range to include only records with a single four-digit publication year. Select a heading for a new search or open a title to inspect its volumes and rights at BHL.

- The [BHL title export](https://www.biodiversitylibrary.org/Data/RIS/bhltitle.ris.zip) supplies CC0 metadata. The monthly refresh reads the publisher's Last-Modified date and merges duplicate bibliography IDs. The offline builder indexes a compact extract in `data/bhl/titles.json.gz`. Browsers fetch relevant word and title blocks as needed.
- [GetNameMetadata](https://www.biodiversitylibrary.org/docs/api3/GetNameMetadata.html) matches scientific names from the two most frequent species and one rotating species per city and era. GitHub Actions uses the repository secret `BHL_API_KEY` for this step alone. Existing matches are reused for 120 days. If a refresh fails the earlier links remain.
- Reuse `web/library/names.json` by matching the exact canonical name, then BHL TitleID to bibliography ID. Page rows contain PageID, ItemID and a volume label. Up to 25 titles ranked by page count and three scans per title are linked. Name recognition may be inaccurate. Other names link directly to BHL. No page text or images are republished. See [BHL terms](https://about.biodiversitylibrary.org/terms-of-use/).

## Species names

[Species names](https://coolcode.ca/museumdrawer/names/) opens a small dated selection from Bánki et al., Catalogue of Life, Catalogue of Life Foundation and contributing checklists. Its [2026 Base release](https://doi.org/10.48580/dgzzv) was issued on 4 December 2026. The application displays selected fields, adapts the layout and abbreviates the classification. See [source citations](https://www.catalogueoflife.org/howto/cite) and [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Follow the release and source links for version-specific citations. The public site may display a different edition.

- An exact scientific search can match an earlier combination or a synonym. The target is the supplied usage.accepted record. The classification, authorship and authority belong to that particular record and release. Common names are neither unique nor available for every record.
- [ChecklistBank](https://www.catalogueoflife.org/tools/api) accepts a public GET to https://api.checklistbank.org/dataset/3LR/nameusage/search with q, content, type, limit and offset. Scientific searches use SCIENTIFIC_NAME with EXACT or STANDARD. Common name searches use VERNACULAR_NAME with STANDARD. Standard search can match individual words. Later pages use the returned usage.datasetKey to stay within the same release. Open a record by that dataset key and usage.id. The source dataset link uses sectorDatasetKey.
- The offline build derives names/local.json from the same validated current GBIF records as the drawer. Count records by exact scientific name, kingdom and region. City links open the corresponding retained capture with the name and kingdom filters applied. The name check does not resolve homonyms, dates of determination or differences between the catalogues. The local records and BHL links retain their own dates, credits and licences.
- Edit web/names/config.json to change the example list, pageSize (1–25) or timeoutMs (1,000–60,000). Each example must have one exact scientific match in the Base release. Run `python3 scripts/collect_names.py` to replace web/names/opening.json only after validating every configured example. Review the saved entries, run the normal tests and build, then commit to main for the existing Pages deployment. The example refresh is manual. The monthly GBIF and BHL schedule is unchanged.
- The Species names lookup and example refresh require no account, application registration or API key. Live results remain in tab memory for up to ten minutes and twenty pages. Requests run one at a time. HTTP 429 pauses new requests for one minute. An unsuccessful search preserves earlier results.

## Privacy

Local specimen and book searches, map cells and filters run locally. On Species names, Search live and result paging send the name, match type and pagination details to ChecklistBank. Opening a prepared search makes no external name request. Loading the site requests static app and data files plus CoolCode’s aggregate visit counter; filter values are never sent to GBIF. Following a source link contacts that external provider. Library and species name searches use the URL fragment, which the browser may keep in history. The site receives numbered file requests. BHL receives a scientific name when you follow its lookup link. The browser needs no API key or secrets.

## Development and publication

```sh
node --test tests/*.test.mjs
python3 -m unittest discover -s tests -v
python3 scripts/build.py
```

The default build is offline and uses only Python’s standard library. To refresh from public GBIF endpoints, run `python3 scripts/collect.py` explicitly. `tests/browser_smoke.py` tests filter interactions, map cells, cards, CSV, snapshots and mobile overflow at a project subpath in CI. It uses the template’s test-only Playwright dependency.

Source is in `web/`, collector/archive code in `scripts/`, and tests in `tests/`. Keep relative URLs for GitHub Pages at `/museumdrawer/`. No CNAME is needed. CI checks pull requests and publishes successful main builds. The shared CoolCode hub owns discovery; `tool.json` is its catalogue record.

## Primary references

- [GBIF Occurrence API](https://techdocs.gbif.org/en/openapi/v1/occurrence): pagination and public search parameters. The provider permits up to 300 rows per page and a 100,000 row offset ceiling; our collector deliberately uses lower bounds.
- [GBIF API conventions](https://techdocs.gbif.org/en/openapi/): paging and range queries.
- [GBIF issue definitions](https://techdocs.gbif.org/en/data-use/occurrence-issues-and-flags): interpretation flags and their limits.
- [GBIF terms and licences](https://www.gbif.org/terms).
- [Fossil Neighbours](https://coolcode.ca/fossilneighbours/) and [Mushroom Calendar](https://coolcode.ca/mushroomcalendar/) for related local explorations.

<!-- schedule-reliability -->
## Schedule reliability

GitHub Actions schedules refreshes through [pages.yml](.github/workflows/pages.yml). GitHub can disable public schedules after 60 days of inactivity. The weekly [schedule guard](.github/workflows/schedule-guard.yml) asks GitHub to keep the listed workflows and the guard itself enabled. It can restore workflows disabled for inactivity, respects manual disables and never collects data.

The [CoolCode VPS watchdog](https://github.com/jsdyer/jsdyer.github.io/tree/main/services/refresh-watchdog) checks the central registry every five minutes. With GitHub App access, it can request an overdue run through GitHub Actions after a grace period. A dispatch alone does not confirm publication. Compare the [run history](https://github.com/jsdyer/museumdrawer/actions) with the [published freshness data](https://coolcode.ca/museumdrawer/data/index.json).
<!-- /schedule-reliability -->

## Browser downloads

The latest and dated specimen files retain their original public JSON URLs. The builder
also packs repeated fields by column for browsers with gzip stream support. Identical
captures share one file. Selecting an earlier capture loads only the selected data.
The library still uses a separate search index and small blocks of titles.

Run `node tests/check-downloads.mjs` after `python3 scripts/build.py` to compare every
decoded field and test fallback to the original JSON. Pages runs this before publication.
The build warns when a compact specimen file exceeds 400,000 bytes.
