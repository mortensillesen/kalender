// Login-session som signeret cookie. Serveren gemmer ingenting:
// cookien indeholder bruger og udløb, og en HMAC-signatur forhindrer forfalskning.

const COOKIE = "session";
const LEVETID_SEK = 60 * 60 * 24 * 60; // 60 dage, så man er logget ind hele december

async function signer(tekst, noegle) {
	const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(noegle), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
	const sig = await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(tekst));
	return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** Sammenligner uden at afsløre via svartid, hvor meget der passede. */
export function ens(a, b) {
	if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
	let forskel = 0;
	for (let i = 0; i < a.length; i++) forskel |= a.charCodeAt(i) ^ b.charCodeAt(i);
	return forskel === 0;
}

export async function loginCookie(bruger, noegle, nu = Date.now()) {
	const data = `${bruger}.${Math.floor(nu / 1000) + LEVETID_SEK}`;
	const vaerdi = `${data}.${await signer(data, noegle)}`;
	return `${COOKIE}=${vaerdi}; Path=/; Max-Age=${LEVETID_SEK}; HttpOnly; Secure; SameSite=Lax`;
}

export function logudCookie() {
	return `${COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax`;
}

/** Returnerer bruger-id fra en gyldig cookie, ellers null. */
export async function brugerFraCookie(cookieHeader, noegle, nu = Date.now()) {
	const fundet = (cookieHeader ?? "").split(/;\s*/).find((c) => c.startsWith(`${COOKIE}=`));
	if (!fundet) return null;
	const [bruger, udloeb, sig] = fundet.slice(COOKIE.length + 1).split(".");
	if (!bruger || !udloeb || !sig) return null;
	if (!ens(sig, await signer(`${bruger}.${udloeb}`, noegle))) return null;
	if (Number(udloeb) * 1000 < nu) return null;
	return bruger;
}
