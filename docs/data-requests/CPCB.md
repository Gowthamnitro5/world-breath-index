# Getting India's CPCB air-quality stations

OpenAQ's public archive holds only ~24 South Asian PM2.5 stations for 2024;
CPCB runs 500+ continuous monitors (CAAQMS). Without them the blind-spot model
can't be scored where it matters most.

Three routes, cheapest first:

1. **data.gov.in real-time AQI API.** Free key after registering at
   https://data.gov.in. Returns current pollutant readings per CPCB station,
   not history. Logging it daily from now builds a truth set going forward
   (a cron running `wbi` daily).
2. **CPCB CCR portal** (https://app.cpcbccr.com/ccr). Station-wise historical
   downloads, one station and date range at a time, behind a captcha. Fine
   for a few dozen stations by hand; not something to automate around.
3. **Formal request to CPCB** for bulk 15-minute or hourly PM2.5 history for
   all CAAQMS stations, 2023–2024, for research. Same shape as the KSNDMC
   request.

**Decision needed from you:** whether to register for a data.gov.in key
(route 1) so the pipeline can start logging Indian truth daily.
