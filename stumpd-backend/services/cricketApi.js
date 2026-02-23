import fetch from "node-fetch";

const API_KEY = "9ba1163b97msheb528901b0b6b28p1615b8jsnc356aa38844f"; 
const BASE_URL = "https://api.cricapi.com/v1";

// List of major ICC International Teams
const ICC_TEAMS = [
    "india", "australia", "england", "south africa", "pakistan", 
    "new zealand", "sri lanka", "west indies", "bangladesh", 
    "afghanistan", "ireland", "zimbabwe", "scotland", "netherlands", "namibia"
];

export async function getMatches() {
    const url = `${BASE_URL}/currentMatches?apikey=${API_KEY}&offset=0`;
    
    try {
        const res = await fetch(url);
        const json = await res.json();

        if (json.status !== "success") return [];

        const filtered = json.data.filter(match => {
            const name = match.name.toLowerCase();
            const type = match.matchType ? match.matchType.toLowerCase() : "";

            // 1. Basic Exclusions (Women, U19, and common domestic/league keywords)
            const isNotDomesticOrYouth = 
                !name.includes("women") && 
                !name.includes("u19") && 
                !name.includes("under-19") &&
                !name.includes("t10") && 
                !name.includes("county");

            // 2. Format Check (Must be an international format)
            const isStandardFormat = ["t20", "odi", "test"].includes(type);

            // 3. Team Check: The match name must contain at least one major ICC team
            const involvesICCTeam = ICC_TEAMS.some(team => name.includes(team));

            return isNotDomesticOrYouth && isStandardFormat && involvesICCTeam;
        });

        console.log(`--- ICC FILTER REPORT ---`);
        console.log(`Raw: ${json.data.length} | ICC Men: ${filtered.length}`);
        
        return filtered;
    } catch (error) {
        console.error("Filter Error:", error.message);
        return [];
    }
}

export async function getMatchPlayers(matchId) {
    try {
        const res = await fetch(`${BASE_URL}/match_info?apikey=${API_KEY}&id=${matchId}`);
        const json = await res.json();
        return json.data?.players || [];
    } catch (error) {
        return [];
    }
}