import emil from "../content/emil.json";
import malthe from "../content/malthe.json";
import { aabenTil, aabningsdato, datoIDanmark, erGyldigDato } from "./dato.js";
import { brugerFraCookie, ens, loginCookie, logudCookie } from "./session.js";

// Hver bruger har sin egen kalender. Koden ligger som hemmelighed: KODE_MALTHE og KODE_EMIL.
const BRUGERE = {
	malthe: { navn: "Malthe", laager: malthe },
	emil: { navn: "Emil", laager: emil },
};

function json(data, status = 200, headers = {}) {
	return new Response(JSON.stringify(data), {
		status,
		headers: {
			"content-type": "application/json; charset=utf-8",
			"cache-control": "no-store",
			...headers,
		},
	});
}

// Testtilstand: ?testdato=ÅÅÅÅ-MM-DD&noegle=... virker kun, når hemmeligheden
// TEST_NOEGLE er sat, og nøglen passer. Ellers bruges den rigtige dato.
function gaeldendeDato(url, env) {
	const testdato = url.searchParams.get("testdato");
	const noegle = url.searchParams.get("noegle");
	if (env.TEST_NOEGLE && noegle === env.TEST_NOEGLE && testdato && erGyldigDato(testdato)) {
		return testdato;
	}
	return datoIDanmark();
}

async function login(request, env) {
	let krop;
	try {
		krop = await request.json();
	} catch {
		return json({ fejl: "Ugyldig forespørgsel" }, 400);
	}
	const id = String(krop.navn ?? "").trim().toLowerCase();
	const kode = env[`KODE_${id.toUpperCase()}`];
	if (!BRUGERE[id] || !kode || !ens(String(krop.kode ?? ""), kode)) {
		return json({ fejl: "Forkert navn eller kode" }, 401);
	}
	return json({ bruger: BRUGERE[id].navn }, 200, { "set-cookie": await loginCookie(id, env.SESSION_NOEGLE) });
}

export default {
	async fetch(request, env) {
		const url = new URL(request.url);
		if (!env.SESSION_NOEGLE) return json({ fejl: "Serveren mangler SESSION_NOEGLE" }, 500);

		if (url.pathname === "/api/login" && request.method === "POST") return login(request, env);
		if (url.pathname === "/api/logud" && request.method === "POST") {
			return json({ ok: true }, 200, { "set-cookie": logudCookie() });
		}

		// Alt herfra kræver login.
		const id = await brugerFraCookie(request.headers.get("cookie"), env.SESSION_NOEGLE);
		const bruger = BRUGERE[id];
		if (!bruger) return json({ fejl: "Ikke logget ind" }, 401);

		const aar = env.AAR;
		const idag = gaeldendeDato(url, env);
		const graense = aabenTil(idag, aar);

		if (url.pathname === "/api/status") {
			return json({ bruger: bruger.navn, aar: Number(aar), idag, aabenTil: graense });
		}

		const match = url.pathname.match(/^\/api\/laage\/(\d{1,2})$/);
		if (match) {
			const nummer = Number(match[1]);
			if (nummer < 1 || nummer > 24) return json({ fejl: "Ukendt låge" }, 404);
			if (nummer > graense) {
				return json({ fejl: "Lågen er ikke åben endnu", aabner: aabningsdato(nummer, aar) }, 403);
			}
			return json({ nummer, ...bruger.laager[nummer - 1] });
		}

		return json({ fejl: "Ikke fundet" }, 404);
	},
};
