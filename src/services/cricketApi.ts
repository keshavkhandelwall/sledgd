const API_KEY = import.meta.env.VITE_CRIC_API_KEY
const BASE_URL = "https://api.cricapi.com/v1"

// src/services/cricketApi.ts
export async function fetchMatches() {
  const res = await fetch(`${BASE_URL}/currentMatches?apikey=${API_KEY}`);
  if (!res.ok) throw new Error("Failed to fetch");
  const json = await res.json();
  return json.data || [];
}