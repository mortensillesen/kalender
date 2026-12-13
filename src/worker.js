import laager from "../content/laager.json";
import { aabenTil, aabningsdato, datoIDanmark, erGyldigDato } from "./dato.js";

function json(data, status = 200) {
	return new Response(JSON.stringify(data), {
		status,
		headers: {
			"content-type": "application/json; charset=utf-8",
			"cache-control": "no-store",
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

export default {
	async fetch(request, env) {
		const url = new URL(request.url);
		const aar = env.AAR;
		const idag = gaeldendeDato(url, env);
		const graense = aabenTil(idag, aar);

		if (url.pathname === "/api/status") {
			return json({ aar: Number(aar), idag, aabenTil: graense });
		}

		const match = url.pathname.match(/^\/api\/laage\/(\d{1,2})$/);
		if (match) {
			const nummer = Number(match[1]);
			if (nummer < 1 || nummer > 24) return json({ fejl: "Ukendt låge" }, 404);
			if (nummer > graense) {
				return json({ fejl: "Lågen er ikke åben endnu", aabner: aabningsdato(nummer, aar) }, 403);
			}
			return json({ nummer, ...laager[nummer - 1] });
		}

		return json({ fejl: "Ikke fundet" }, 404);
	},
};
