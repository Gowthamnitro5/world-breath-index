# Data request: KSNDMC gram-panchayat rain gauges

**Why a request, not a scraper.** KSNDMC runs telemetric rain gauges (TRGs) in
nearly every gram panchayat in Karnataka, so a place like Ramasagara has its
own reading. Its website shows daily district reports only, says the data is
"not for commercial or decision purposes", and asks users to contact KSNDMC
for validated data. So we ask.

**What the open data already covers.** IMD's 0.25° grid (`wbi.cli rain`,
`rain-at`) gives every village a daily series back to 1901, but about 27 km
wide. Gauges would show what that grid smooths out: hill and coast gradients,
and local cloudbursts.

## Who to contact

Karnataka State Natural Disaster Monitoring Centre, Major Sandeep Unnikrishnan
Road, Attur Layout, Yelahanka, Bengaluru 560064. Use the contact page on
https://www.ksndmc.org (check the current email and phone there before sending).

## Draft email

> **Subject:** Request for gram-panchayat rain-gauge data for research — Alt Carbon
>
> Dear Director,
>
> I'm Gowtham from Alt Carbon, Bengaluru. We're building an open research
> index of rainfall, air quality and warming across India, and would like to
> use KSNDMC's telemetric rain-gauge data at gram-panchayat level for
> Karnataka.
>
> **Requested:**
> 1. Gauge metadata: station ID, gram panchayat, hobli, taluk, district, latitude, longitude, elevation, install date.
> 2. Daily rainfall (08:30–08:30 IST) per gauge, from install to date.
> 3. Hourly rainfall where available, for the last five years.
>
> **Use:** [research only / research and commercial — choose one]. We'd
> compare gauges with IMD's gridded rainfall, credit KSNDMC on everything we
> publish, and share our findings and any quality flags with you.
>
> **Format:** CSV or any machine-readable format; an API key would also work.
> We're happy to sign a data-use agreement and to pay any applicable fee.
>
> Thank you,
> Gowtham
> Alt Carbon · [your email]

## Before sending

- Decide the use line. Commercial use changes what KSNDMC can agree to.
- The same request works, with names changed, for Telangana (TGDPS),
  Andhra Pradesh (APSDPS) and Maharashtra (Mahavedh) gauge networks.
- IMD station-level daily rainfall is also available on request through IMD
  Pune's data supply portal (fees apply for some uses).
