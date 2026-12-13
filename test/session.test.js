import test from "node:test";
import assert from "node:assert/strict";
import { brugerFraCookie, loginCookie } from "../src/session.js";

const vaerdi = (setCookie) => setCookie.split(";")[0];

test("gyldig cookie giver brugeren tilbage", async () => {
	const c = vaerdi(await loginCookie("emil", "hemmelig"));
	assert.equal(await brugerFraCookie(`andet=1; ${c}`, "hemmelig"), "emil");
});

test("cookie kan ikke forfalskes eller bruges efter udløb", async () => {
	const c = vaerdi(await loginCookie("emil", "hemmelig"));
	assert.equal(await brugerFraCookie(c.replace("emil", "malthe"), "hemmelig"), null);
	assert.equal(await brugerFraCookie(c, "anden-noegle"), null);
	assert.equal(await brugerFraCookie(c, "hemmelig", Date.now() + 61 * 86400000), null);
	assert.equal(await brugerFraCookie(null, "hemmelig"), null);
});
