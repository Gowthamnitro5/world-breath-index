export const SNAPSHOT = {
  takenAt: "24 Dec 2026, 02:58 IST",
  source: "India Pollution Source-Hunter snapshot",
};

export const CITIES = [
  { id: "kolkata", name: "Kolkata", lat: 22.5726, lon: 88.3639, pm25: 294.3, pm10: 298.0, aqi: 244, windKmh: 2.1, windFrom: "ENE", upwindFires: 0, fireShare: 3.3, trafficShare: 60.1, industryShare: 33.3 },
  { id: "delhi", name: "Delhi", lat: 28.6139, lon: 77.209, pm25: 257.0, pm10: 267.3, aqi: 450, windKmh: 5.2, windFrom: "ENE", upwindFires: 35, fireShare: 21.2, trafficShare: 48.7, industryShare: 30.1 },
  { id: "gurugram", name: "Gurugram", lat: 28.4595, lon: 77.0266, pm25: 234.2, pm10: 245.9, aqi: 342, windKmh: 8.1, windFrom: "ENE", upwindFires: 36, fireShare: 23.7, trafficShare: 38.8, industryShare: 37.5 },
  { id: "patna", name: "Patna", lat: 25.5941, lon: 85.1376, pm25: 204.4, pm10: 210.5, aqi: 239, windKmh: 2.8, windFrom: "SSE", upwindFires: 2, fireShare: 5.1, trafficShare: 52.5, industryShare: 42.4 },
  { id: "lucknow", name: "Lucknow", lat: 26.8467, lon: 80.9462, pm25: 182.1, pm10: 197.9, aqi: 246, windKmh: 6.6, windFrom: "E", upwindFires: 0, fireShare: 5.9, trafficShare: 39.2, industryShare: 54.9 },
  { id: "jaipur", name: "Jaipur", lat: 26.9124, lon: 75.7873, pm25: 76.1, pm10: 83.4, aqi: 168, windKmh: 9.4, windFrom: "NE", upwindFires: 1, fireShare: 10.3, trafficShare: 40.7, industryShare: 49.0 },
  { id: "mumbai", name: "Mumbai", lat: 19.076, lon: 72.8777, pm25: 60.5, pm10: 64.7, aqi: 156, windKmh: 1.8, windFrom: "NNE", upwindFires: 4, fireShare: 6.6, trafficShare: 50.2, industryShare: 43.2 },
  { id: "hyderabad", name: "Hyderabad", lat: 17.385, lon: 78.4867, pm25: 56.0, pm10: 61.7, aqi: 143, windKmh: 8.0, windFrom: "SE", upwindFires: 6, fireShare: 17.6, trafficShare: 30.0, industryShare: 52.4 },
  { id: "ahmedabad", name: "Ahmedabad", lat: 23.0225, lon: 72.5714, pm25: 55.4, pm10: 63.3, aqi: 128, windKmh: 8.0, windFrom: "NNW", upwindFires: 0, fireShare: 8.2, trafficShare: 56.9, industryShare: 34.9 },
  { id: "bengaluru", name: "Bengaluru", lat: 12.9716, lon: 77.5946, pm25: 39.6, pm10: 44.9, aqi: 96, windKmh: 10.4, windFrom: "E", upwindFires: 2, fireShare: 14.3, trafficShare: 40.3, industryShare: 45.4 },
  { id: "pune", name: "Pune", lat: 18.5204, lon: 73.8567, pm25: 39.5, pm10: 45.1, aqi: 122, windKmh: 1.7, windFrom: "SSW", upwindFires: 1, fireShare: 7.6, trafficShare: 63.5, industryShare: 28.9 },
  { id: "chennai", name: "Chennai", lat: 13.0827, lon: 80.2707, pm25: 37.0, pm10: 44.2, aqi: 134, windKmh: 9.4, windFrom: "NE", upwindFires: 0, fireShare: 10.1, trafficShare: 31.0, industryShare: 58.9 },
];

export const FIRES = [
  { lat: 30.9, lon: 75.8, frp: 18 },
  { lat: 30.3, lon: 76.4, frp: 22 },
  { lat: 29.7, lon: 76.9, frp: 16 },
  { lat: 29.2, lon: 77.3, frp: 12 },
  { lat: 31.4, lon: 75.2, frp: 14 },
  { lat: 23.8, lon: 85.3, frp: 9 },
  { lat: 22.4, lon: 87.1, frp: 8 },
  { lat: 21.2, lon: 81.6, frp: 11 },
  { lat: 19.9, lon: 79.1, frp: 7 },
  { lat: 17.4, lon: 78.1, frp: 6 },
];

export const INDUSTRY = [
  { name: "Howrah belt", lat: 22.59, lon: 88.31 },
  { name: "Delhi-NCR industry", lat: 28.67, lon: 77.32 },
  { name: "Gurugram belt", lat: 28.42, lon: 76.98 },
  { name: "Patna periphery", lat: 25.55, lon: 85.2 },
  { name: "Lucknow industry", lat: 26.9, lon: 80.99 },
  { name: "Mumbai-Trombay", lat: 19.0, lon: 72.9 },
  { name: "Hyderabad west", lat: 17.44, lon: 78.35 },
  { name: "Ahmedabad east", lat: 23.05, lon: 72.65 },
  { name: "Peenya", lat: 13.03, lon: 77.52 },
  { name: "Pune MIDC", lat: 18.63, lon: 73.8 },
  { name: "Chennai north", lat: 13.16, lon: 80.3 },
  { name: "Jaipur east", lat: 26.9, lon: 75.86 },
];

export const INDIA_OUTLINE = [
  [68.1, 23.7], [68.8, 24.3], [70.0, 24.4], [71.0, 24.7], [72.6, 21.1], [72.8, 19.1],
  [73.0, 17.9], [73.8, 15.8], [74.8, 13.0], [75.8, 11.4], [76.6, 8.9], [77.5, 8.1],
  [79.8, 10.3], [80.3, 13.1], [80.2, 15.9], [82.3, 16.6], [83.3, 17.7], [85.1, 19.5],
  [86.9, 21.0], [88.1, 21.6], [89.0, 22.0], [88.2, 24.5], [88.9, 26.0], [89.8, 25.3],
  [91.7, 25.1], [92.0, 24.0], [93.3, 24.1], [94.2, 25.2], [95.2, 26.6], [97.4, 27.1],
  [97.1, 28.3], [96.0, 29.3], [94.6, 29.2], [92.1, 27.8], [90.0, 26.8], [88.8, 27.1],
  [88.1, 27.9], [86.7, 28.1], [85.0, 28.3], [83.9, 29.2], [81.0, 30.2], [79.2, 31.0],
  [78.7, 32.5], [78.9, 33.2], [78.4, 34.0], [77.8, 35.5], [76.8, 34.7], [75.8, 34.5],
  [74.5, 34.7], [73.8, 33.2], [74.4, 32.3], [75.3, 32.3], [74.6, 31.0], [74.5, 30.0],
  [73.9, 29.0], [72.8, 27.8], [71.1, 27.8], [70.6, 26.7], [69.5, 26.0], [68.8, 24.3],
  [68.1, 23.7],
];
