import test from "node:test";
import assert from "node:assert/strict";
import { aabenTil, datoIDanmark } from "../src/dato.js";

test("lågen åbner ved midnat dansk tid, ikke UTC", () => {
	// 23:30 UTC den 13. er 00:30 den 14. i Danmark (vintertid, UTC+1).
	assert.equal(datoIDanmark(new Date("2026-12-13T23:30:00Z")), "2026-12-14");
	assert.equal(datoIDanmark(new Date("2026-12-13T22:59:00Z")), "2026-12-13");
});

test("aabenTil følger datoen i december", () => {
	assert.equal(aabenTil("2026-11-30", "2026"), 0);
	assert.equal(aabenTil("2026-12-01", "2026"), 1);
	assert.equal(aabenTil("2026-12-13", "2026"), 13);
	assert.equal(aabenTil("2026-12-24", "2026"), 24);
	assert.equal(aabenTil("2026-12-25", "2026"), 24);
	assert.equal(aabenTil("2027-01-05", "2026"), 24);
	assert.equal(aabenTil("2025-12-20", "2026"), 0);
});
