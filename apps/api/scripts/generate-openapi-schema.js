#!/usr/bin/env node

// Downloads the OpenAPI document from a running API (Swagger JSON at /api-json)
// and writes it to docs/openapi.json at the repository root.
// Usage: make openapi   (or: API_URL=http://localhost:8080 node scripts/generate-openapi-schema.js)
// The API must be running. If it cannot be reached, the script exits 1 and
// leaves docs/openapi.json unchanged.

const fs = require("fs");
const path = require("path");
const https = require("https");
const http = require("http");

const API_URL = process.env.API_URL || "http://localhost:8080";
const OUTPUT_PATH = path.join(__dirname, "../../../docs/openapi.json");

// Download the OpenAPI spec from the running API.
function downloadOpenAPISpec(url) {
  return new Promise((resolve, reject) => {
    const specUrl = `${url}/api-json`;
    console.log(`Downloading OpenAPI spec from ${specUrl}`);

    const client = url.startsWith("https") ? https : http;

    client
      .get(specUrl, res => {
        if (res.statusCode !== 200) {
          res.resume();
          reject(new Error(`HTTP ${res.statusCode} from ${specUrl}`));
          return;
        }

        let data = "";

        res.on("data", chunk => {
          data += chunk;
        });

        res.on("end", () => {
          try {
            const spec = JSON.parse(data);

            spec.info = spec.info || {};
            spec.info.title = "Cinematik API";
            spec.info.description =
              "Cinematik API - Movie management platform backend";
            spec.info.version = "0.1.1";

            spec.servers = [
              {
                url: "http://localhost:8080",
                description: "Local API (make api)",
              },
            ];

            resolve(spec);
          } catch (error) {
            reject(new Error(`Failed to parse OpenAPI spec: ${error.message}`));
          }
        });
      })
      .on("error", error => {
        reject(error);
      });
  });
}

async function generateSchema() {
  try {
    const spec = await downloadOpenAPISpec(API_URL);

    fs.mkdirSync(path.dirname(OUTPUT_PATH), { recursive: true });
    fs.writeFileSync(OUTPUT_PATH, `${JSON.stringify(spec, null, 2)}\n`);

    console.log(`OpenAPI schema written to ${OUTPUT_PATH}`);
    console.log(`Paths: ${Object.keys(spec.paths || {}).length}`);
  } catch (error) {
    const reason = error.message || error.code || String(error);
    console.error(`Could not get the OpenAPI spec from ${API_URL}: ${reason}`);
    console.error(
      "Start the API first (make db, then make api). docs/openapi.json is unchanged.",
    );
    process.exit(1);
  }
}

if (require.main === module) {
  generateSchema();
}

module.exports = { generateSchema };
