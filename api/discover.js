import { discoverOpportunities, fetchOpportunityDetail } from "../server/discover.js";

function sendJson(res, status, body) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (status === 200) res.setHeader("Cache-Control", "s-maxage=300, stale-while-revalidate=600");
  else res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(body));
}

export default async function handler(req, res) {
  if (req.method === "OPTIONS") {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");
    res.statusCode = 204;
    return res.end();
  }
  try {
    let params = {};
    if (req.method === "GET") {
      const u = new URL(req.url || "/api/discover", "http://localhost");
      for (const [k, v] of u.searchParams.entries()) params[k] = v;
    } else if (req.method === "POST") {
      let body = req.body;
      if (typeof body === "string") body = JSON.parse(body || "{}");
      if (!body || typeof body !== "object") {
        const chunks = [];
        for await (const c of req) chunks.push(c);
        body = JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}");
      }
      params = body || {};
    } else {
      return sendJson(res, 405, { error: "Method not allowed" });
    }

    if (params.action === "detail") {
      const detail = await fetchOpportunityDetail(params);
      return sendJson(res, 200, detail);
    }
    const data = await discoverOpportunities(params);
    return sendJson(res, 200, data);
  } catch (err) {
    return sendJson(res, 500, { error: (err && err.message) || "Discovery search failed" });
  }
}
