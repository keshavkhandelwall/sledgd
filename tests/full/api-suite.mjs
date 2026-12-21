const API_URL = process.env.E2E_API_URL ?? "http://localhost:4000";
const API_TIMEOUT_MS = Number(process.env.E2E_API_TIMEOUT_MS ?? "12000");

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

async function fetchJson(path, init = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), API_TIMEOUT_MS);

  try {
    const res = await fetch(`${API_URL}${path}`, {
      ...init,
      signal: controller.signal,
      headers: {
        Accept: "application/json",
        ...(init.headers || {}),
      },
    });

    const text = await res.text();
    let json;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      throw new Error(`Expected JSON but got: ${text.slice(0, 200)}`);
    }

    return {
      status: res.status,
      ok: res.ok,
      json,
    };
  } finally {
    clearTimeout(timer);
  }
}

async function runHardCheck(name, checkFn, failures) {
  try {
    await checkFn();
    console.log(`PASS: ${name}`);
  } catch (error) {
    failures.push(`${name}: ${error?.message || String(error)}`);
    console.error(`FAIL: ${name}`);
  }
}

async function runSoftCheck(name, checkFn, warnings) {
  try {
    await checkFn();
    console.log(`PASS: ${name}`);
  } catch (error) {
    warnings.push(`${name}: ${error?.message || String(error)}`);
    console.warn(`WARN: ${name}`);
  }
}

function makeTempApiUser() {
  const seed = `${Date.now()}_${Math.floor(Math.random() * 100000)}`;
  return {
    username: `api_${Date.now()}`,   // limit: 20 characters
    identifier: `api_e2e_${seed}@example.test`,
    password: `ApiE2E_${seed}_Pass!`,
  };
}

export async function runApiSuite() {
  const hardFailures = [];
  const softWarnings = [];
  const authUser = makeTempApiUser();

  console.log(`Running API suite against ${API_URL}`);

  await runHardCheck("API health endpoint responds", async () => {
    const { ok, status, json } = await fetchJson("/api/health");
    assert(ok, `HTTP ${status}`);
    assert(json && typeof json === "object", "Health response must be an object");
    assert(Object.prototype.hasOwnProperty.call(json, "ok"), "Health response must include ok field");
  }, hardFailures);

  await runHardCheck("World cup matches endpoint returns list", async () => {
    const { ok, status, json } = await fetchJson("/api/world-cup-matches");
    assert(ok, `HTTP ${status}`);
    assert(Array.isArray(json), "Expected an array of matches");
    assert(json.length > 0, "Expected at least one match");

    const match = json[0];
    assert(typeof match.id === "string" && match.id.length > 0, "First match missing id");
    assert(typeof match.team1 === "string" && match.team1.length > 0, "First match missing team1");
    assert(typeof match.team2 === "string" && match.team2.length > 0, "First match missing team2");
  }, hardFailures);

  await runHardCheck("Fallback match details endpoint works", async () => {
    const { ok, status, json } = await fetchJson("/api/match/f1");
    assert(ok, `HTTP ${status}`);
    assert(json?.success === true, "Expected success=true");
    assert(json?.match && typeof json.match === "object", "Expected match object");
    assert(typeof json.match.team1 === "string", "match.team1 missing");
    assert(typeof json.match.team2 === "string", "match.team2 missing");
  }, hardFailures);

  await runHardCheck("Fallback prediction endpoint works", async () => {
    const { ok, status, json } = await fetchJson("/api/predict/f1");
    assert(ok, `HTTP ${status}`);
    assert(json?.success === true, "Expected success=true");
    assert(json?.prediction && typeof json.prediction === "object", "Expected prediction object");

    const t1 = Number(json.prediction.t1Prob);
    const t2 = Number(json.prediction.t2Prob);
    assert(Number.isFinite(t1) && Number.isFinite(t2), "Prediction probabilities must be numbers");
    assert(t1 >= 0 && t1 <= 100, "t1Prob out of range");
    assert(t2 >= 0 && t2 <= 100, "t2Prob out of range");
    assert(t1 + t2 >= 99 && t1 + t2 <= 101, `Probabilities should sum to ~100, got ${t1 + t2}`);
  }, hardFailures);

  await runHardCheck("Auth signup and login endpoints work", async () => {
    const signup = await fetchJson("/api/auth/signup", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        identifier: authUser.identifier,
        username: authUser.username,
        password: authUser.password,
      }),
    });

    assert(signup.ok, `Signup failed with HTTP ${signup.status}`);
    assert(signup.json?.success === true, "Signup should return success=true");
    assert(typeof signup.json?.user?.id === "string", "Signup should return user id");

    const login = await fetchJson("/api/auth/login", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        identifier: authUser.identifier,
        password: authUser.password,
      }),
    });

    assert(login.ok, `Login failed with HTTP ${login.status}`);
    assert(login.json?.success === true, "Login should return success=true");
    assert(login.json?.user?.username === authUser.username, "Login username should match temp user");
  }, hardFailures);

  await runHardCheck("Reviews CRUD and reactions flow works", async () => {
    const comment = `API_E2E_REVIEW_${Date.now()}`;

    const create = await fetchJson("/api/reviews/f1", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        username: authUser.username,
        rating: 8,
        comment,
        team: "IND",
      }),
    });

    assert(create.ok, `Create review failed with HTTP ${create.status}`);
    assert(create.json?.success === true, "Create review should return success=true");

    const reviewId = create.json?.review?._id;
    assert(typeof reviewId === "string" && reviewId.length > 0, "Create review should return _id");

    const list = await fetchJson("/api/reviews/f1?sort=recent");
    assert(list.ok, `List reviews failed with HTTP ${list.status}`);
    assert(list.json?.success === true, "List reviews should return success=true");
    assert(Array.isArray(list.json?.reviews), "List reviews should return reviews array");
    assert(list.json.reviews.some((r) => r?._id === reviewId), "Created review should be present in list");

    const reactor = `${authUser.username}_reactor`;
    const like = await fetchJson(`/api/reviews/f1/${reviewId}/like`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ username: reactor }),
    });
    assert(like.ok, `Like review failed with HTTP ${like.status}`);
    assert(like.json?.success === true, "Like review should return success=true");
    assert(like.json?.liked === true, "Like response should set liked=true");

    const dislike = await fetchJson(`/api/reviews/f1/${reviewId}/dislike`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ username: reactor }),
    });
    assert(dislike.ok, `Dislike review failed with HTTP ${dislike.status}`);
    assert(dislike.json?.success === true, "Dislike review should return success=true");
    assert(dislike.json?.disliked === true, "Dislike response should set disliked=true");

    const profile = await fetchJson(`/api/users/${encodeURIComponent(authUser.username)}`);
    assert(profile.ok, `User profile failed with HTTP ${profile.status}`);
    assert(profile.json?.success === true, "User profile should return success=true");
    assert(Array.isArray(profile.json?.reviews), "User profile should include reviews array");
    assert(profile.json.reviews.length > 0, "User profile should include at least one review");

    const remove = await fetchJson(`/api/reviews/f1/${reviewId}`, {
      method: "DELETE",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ username: authUser.username }),
    });
    assert(remove.ok, `Delete review failed with HTTP ${remove.status}`);
    assert(remove.json?.success === true, "Delete review should return success=true");
  }, hardFailures);

  await runHardCheck("Save ratings endpoint accepts payload", async () => {
    const saveRatings = await fetchJson("/api/save-ratings", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        matchId: "f1",
        team: "IND",
        ratings: {
          "Virat Kohli": 8.5,
          "Rohit Sharma": 7.5,
        },
      }),
    });

    assert(saveRatings.ok, `Save ratings failed with HTTP ${saveRatings.status}`);
    assert(saveRatings.json?.success === true, "Save ratings should return success=true");
  }, hardFailures);

  await runSoftCheck("Feed endpoint responds", async () => {
    const { ok, status, json } = await fetchJson("/api/feed?sort=recent");
    assert(ok, `HTTP ${status}`);
    assert(json?.success === true, "Expected success=true");
    assert(Array.isArray(json?.reviews), "Expected reviews array");
  }, softWarnings);

  await runSoftCheck("Match rankings endpoint responds", async () => {
    const { ok, status, json } = await fetchJson("/api/rankings/matches");
    assert(ok, `HTTP ${status}`);
    assert(json?.success === true, "Expected success=true");
    assert(Array.isArray(json?.rankings), "Expected rankings array");
  }, softWarnings);

  await runSoftCheck("Player rankings endpoint responds", async () => {
    const { ok, status, json } = await fetchJson("/api/rankings/players");
    assert(ok, `HTTP ${status}`);
    assert(json?.success === true, "Expected success=true");
    assert(Array.isArray(json?.rankings), "Expected rankings array");
  }, softWarnings);

  await runSoftCheck("Global search endpoint responds", async () => {
    const { ok, status, json } = await fetchJson("/api/search/global?q=virat");
    assert(ok, `HTTP ${status}`);
    assert(json?.success === true, "Expected success=true");
    assert(Array.isArray(json?.players), "Expected players array");
    assert(Array.isArray(json?.matches), "Expected matches array");
  }, softWarnings);

  await runSoftCheck("IPL highlights endpoint responds", async () => {
    const { ok, status, json } = await fetchJson("/api/ipl/highlights");
    assert(ok, `HTTP ${status}`);
    assert(json?.success === true, "Expected success=true");
    assert(Array.isArray(json?.highlights), "Expected highlights array");
  }, softWarnings);

  await runSoftCheck("IPL leaderboard endpoint responds", async () => {
    const { ok, status, json } = await fetchJson("/api/ipl/leaderboard");
    assert(ok, `HTTP ${status}`);
    assert(json?.success === true, "Expected success=true");
    assert(Array.isArray(json?.leaderboard), "Expected leaderboard array");
  }, softWarnings);

  await runSoftCheck("IPL player endpoint responds for a known player", async () => {
    const leaderboard = await fetchJson("/api/ipl/leaderboard");
    const fallbackNames = ["Virat Kohli", "Rohit Sharma", "MS Dhoni"];

    const leaderNames = leaderboard.ok && leaderboard.json?.success === true && Array.isArray(leaderboard.json?.leaderboard)
      ? leaderboard.json.leaderboard.map((p) => p?.name).filter(Boolean).slice(0, 5)
      : [];

    const candidateNames = [...leaderNames, ...fallbackNames];
    assert(candidateNames.length > 0, "No candidate names available for player endpoint check");

    let success = false;
    for (const name of candidateNames) {
      const player = await fetchJson(`/api/ipl/player/${encodeURIComponent(name)}`);
      if (player.ok && player.json?.success === true && player.json?.player?.name) {
        success = true;
        break;
      }
    }

    assert(success, "Could not find a player profile response for tested candidates");
  }, softWarnings);

  if (softWarnings.length > 0) {
    console.warn("\nAPI suite completed with warnings:");
    for (const warning of softWarnings) {
      console.warn(`- ${warning}`);
    }
  }

  if (hardFailures.length > 0) {
    console.error("\nAPI suite failed:");
    for (const failure of hardFailures) {
      console.error(`- ${failure}`);
    }
    throw new Error(`API suite failed with ${hardFailures.length} hard failure(s)`);
  }

  console.log("PASS: API suite completed.");
}

if (process.argv[1]) {
  const directPath = process.argv[1].replace(/\\/g, "/");
  const directUrl = new URL(`file:///${directPath.startsWith("/") ? directPath.slice(1) : directPath}`);
  if (import.meta.url === directUrl.href) {
    runApiSuite().catch((error) => {
      console.error(error?.stack || error);
      process.exit(1);
    });
  }
}
