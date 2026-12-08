import assert from "node:assert/strict";
import test from "node:test";
import { sameOrigin } from "../app/lib/origin.ts";

const request = (headers) => new Request("http://internal:3000/api/ask", {method: "POST", headers});

test("same-site browser requests pass, including behind a proxy", () => {
  assert.equal(sameOrigin(request({origin: "http://127.0.0.1:3017", host: "127.0.0.1:3017"})), true);
  assert.equal(sameOrigin(request({origin: "https://kindred.app", host: "internal:3000", "x-forwarded-host": "kindred.app"})), true);
  assert.equal(sameOrigin(request({})), true);
});

test("other sites are refused", () => {
  assert.equal(sameOrigin(request({origin: "https://evil.example", host: "kindred.app"})), false);
  assert.equal(sameOrigin(request({origin: "not a url", host: "kindred.app"})), false);
});
