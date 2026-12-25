# World Breath Index

## Intent
A world pollution index that ranks cities by how bad and how trapped the air is, then opens a playable 3D breath view for the chosen city.

## Goals
- About 40 major cities with live Open-Meteo PM2.5, US AQI, and wind.
- A transparent Breath Index: pollution raised when wind is weak.
- Globe ranking plus the existing Three.js + Rapier city lab.

## Non-goals
- Official AQI replacement, chemical source apportionment, or a full station network.

## Score
`breath = pm25 * (1 + 0.9 * stagnation)` where `stagnation = clamp((12 - windKmh) / 12, 0, 1)`.
