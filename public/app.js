// Lågernes blandede placering og størrelse styres af grid-template-areas i style.css.
// De ligger i talrækkefølge i HTML'en, så tastaturet går fra 1 til 24.
const STORE = new Set([6, 24]);

const $ = (id) => document.getElementById(id);
const plade = $("plade");
const besked = $("besked");
const dialog = $("indhold");
const loginForm = $("login");
// Testtilstandens parametre (?testdato=...&noegle=...) sendes videre til serveren.
const foresp = location.search;

let status = null;
// Hvad denne bruger har åbnet og svaret, gemt på enheden: { aar, laager: [], svar: { nummer: { valg, rigtigt } } }
let gemt = null;

function lagerNoegle() {
	return `kalender-${status.bruger.toLowerCase()}`;
}

function hentGemt() {
	try {
		const g = JSON.parse(localStorage.getItem(lagerNoegle()));
		if (g && g.aar === status.aar) return { aar: g.aar, laager: g.laager ?? [], svar: g.svar ?? {} };
	} catch {}
	return { aar: status.aar, laager: [], svar: {} };
}

function gem() {
	try {
		localStorage.setItem(lagerNoegle(), JSON.stringify(gemt));
	} catch {}
}

let beskedTimer;
function visBesked(tekst) {
	besked.textContent = tekst;
	besked.classList.add("vis");
	clearTimeout(beskedTimer);
	beskedTimer = setTimeout(() => besked.classList.remove("vis"), 3000);
}

function dageTil(nummer) {
	const aabner = Date.parse(`${status.aar}-12-${String(nummer).padStart(2, "0")}`);
	return Math.round((aabner - Date.parse(status.idag)) / 86400000);
}

function ventetekst(nummer) {
	const dage = dageTil(nummer);
	if (dage === 1) return `Låge ${nummer} åbner i morgen`;
	if (dage <= 31) return `Låge ${nummer} åbner om ${dage} dage`;
	return `Låge ${nummer} åbner den ${nummer}. december`;
}

function opdaterUndertitel() {
	const kanAabnes =
		status.aabenTil === 0 ? "Første låge åbner den 1. december"
		: status.aabenTil === 24 ? "Alle 24 låger kan åbnes"
		: `Låge 1 til ${status.aabenTil} kan åbnes`;
	const svar = Object.values(gemt.svar);
	const point = svar.length ? ` · ${svar.filter((s) => s.rigtigt).length} rigtige af ${svar.length}` : "";
	$("undertitel").textContent = kanAabnes + point;
}

function bygPlade() {
	plade.replaceChildren();
	const idagNummer = status.idag === `${status.aar}-12-${String(status.aabenTil).padStart(2, "0")}` ? status.aabenTil : 0;
	for (let nummer = 1; nummer <= 24; nummer++) {
		const knap = document.createElement("button");
		knap.type = "button";
		knap.className = STORE.has(nummer) ? "laage stor" : "laage";
		knap.style.gridArea = `l${nummer}`;
		knap.dataset.nummer = nummer;
		knap.innerHTML = `<span class="bag" aria-hidden="true">★</span>
			<span class="klap"><span class="forside"><span class="tal">${nummer}</span></span><span class="bagside"></span></span>`;
		const laast = nummer > status.aabenTil;
		const aabnet = gemt.laager.includes(nummer);
		if (laast) {
			knap.setAttribute("aria-disabled", "true");
			knap.setAttribute("aria-label", `${ventetekst(nummer)}. Låst.`);
		} else {
			knap.setAttribute("aria-label", `Låge ${nummer}${aabnet ? ", åbnet" : ""}`);
		}
		if (nummer === idagNummer) knap.classList.add("idag");
		if (!laast && aabnet) knap.classList.add("aabnet");
		knap.addEventListener("click", () => klik(knap, nummer));
		plade.append(knap);
	}
	placerMotiv();
}

// Hver låges forside får det udsnit af motivet, der ligger under den.
function placerMotiv() {
	plade.style.setProperty("--pw", `${plade.clientWidth}px`);
	plade.style.setProperty("--ph", `${plade.clientHeight}px`);
	for (const knap of plade.children) {
		knap.style.setProperty("--px", `${knap.offsetLeft}px`);
		knap.style.setProperty("--py", `${knap.offsetTop}px`);
	}
}
new ResizeObserver(placerMotiv).observe(plade);

async function klik(knap, nummer) {
	if (nummer > status.aabenTil) {
		knap.classList.remove("ryst");
		void knap.offsetWidth; // genstarter animationen
		knap.classList.add("ryst");
		visBesked(ventetekst(nummer));
		return;
	}
	let data;
	try {
		const svar = await fetch(`/api/laage/${nummer}${foresp}`);
		if (svar.status === 401) return start(); // sessionen er udløbet
		data = await svar.json();
		if (!svar.ok) throw new Error(data.fejl);
	} catch (fejl) {
		visBesked(fejl.message || "Kunne ikke hente lågen. Prøv igen.");
		return;
	}
	const foersteGang = !gemt.laager.includes(nummer);
	if (foersteGang) gemt.laager.push(nummer);
	gem();
	knap.classList.add("aabnet");
	knap.setAttribute("aria-label", `Låge ${nummer}, åbnet`);
	// Første gang venter vi, til lågen er svunget op, før indholdet vises.
	const rolig = matchMedia("(prefers-reduced-motion: reduce)").matches;
	if (foersteGang && !rolig) await new Promise((r) => setTimeout(r, 900));
	visIndhold(data);
}

function afsnit(tekst, klasse) {
	const p = document.createElement("p");
	p.textContent = tekst;
	if (klasse) p.className = klasse;
	return p;
}

// Én funktion pr. indholdstype. Nye typer tilføjes her.
const VISERE = {
	tekst(krop, data) {
		krop.append(afsnit(data.tekst));
	},
	billede(krop, data) {
		const img = document.createElement("img");
		img.src = data.src;
		img.alt = data.alt ?? "";
		krop.append(img);
		if (data.tekst) VISERE.tekst(krop, data);
	},
	link(krop, data) {
		if (data.tekst) VISERE.tekst(krop, data);
		const a = document.createElement("a");
		a.href = data.url;
		a.textContent = data.linktekst ?? data.url;
		a.target = "_blank";
		a.rel = "noopener";
		krop.append(a);
	},
	// Ét spørgsmål med svarmuligheder. Man får ét forsøg, og svaret huskes.
	quiz(krop, data) {
		const liste = document.createElement("div");
		liste.className = "quiz-svar";
		const resultat = afsnit("", "quiz-resultat");
		resultat.setAttribute("role", "status");
		const forklaring = afsnit("", "quiz-forklaring");

		const visSvar = (valg) => {
			[...liste.children].forEach((knap, i) => {
				knap.disabled = true;
				if (i === data.rigtigt) knap.classList.add("rigtig");
				else if (i === valg) knap.classList.add("forkert");
			});
			resultat.textContent = valg === data.rigtigt ? "Rigtigt!" : `Forkert. Det rigtige svar er: ${data.svar[data.rigtigt]}`;
			forklaring.textContent = data.forklaring ?? "";
		};

		data.svar.forEach((tekst, i) => {
			const knap = document.createElement("button");
			knap.type = "button";
			knap.textContent = tekst;
			knap.addEventListener("click", () => {
				gemt.svar[data.nummer] = { valg: i, rigtigt: i === data.rigtigt };
				gem();
				opdaterUndertitel();
				visSvar(i);
			});
			liste.append(knap);
		});
		krop.append(afsnit(data.spoergsmaal, "quiz-spoergsmaal"), liste, resultat, forklaring);
		const tidligere = gemt.svar[data.nummer];
		if (tidligere) visSvar(tidligere.valg);
	},
};

function visIndhold(data) {
	$("indhold-nummer").textContent = data.nummer;
	$("indhold-titel").textContent = data.titel ?? (data.type === "quiz" ? "Dagens spørgsmål" : "");
	const krop = $("indhold-krop");
	krop.replaceChildren();
	(VISERE[data.type] ?? VISERE.tekst)(krop, data);
	dialog.showModal();
}

// Klik uden for dialogens indhold lukker den.
dialog.addEventListener("click", (e) => {
	if (e.target === dialog) dialog.close();
});

function visLogin() {
	status = null;
	$("ramme").hidden = true;
	loginForm.hidden = false;
	$("overskrift").textContent = "Julekalender";
	$("undertitel").textContent = "Log ind for at se din kalender";
}

loginForm.addEventListener("submit", async (e) => {
	e.preventDefault();
	const felter = new FormData(loginForm);
	$("loginfejl").textContent = "";
	try {
		const svar = await fetch("/api/login", {
			method: "POST",
			headers: { "content-type": "application/json" },
			body: JSON.stringify({ navn: felter.get("navn"), kode: felter.get("kode") }),
		});
		if (!svar.ok) {
			$("loginfejl").textContent = svar.status === 401 ? "Koden passer ikke. Prøv igen." : "Noget gik galt. Prøv igen.";
			return;
		}
	} catch {
		$("loginfejl").textContent = "Ingen forbindelse. Prøv igen.";
		return;
	}
	loginForm.reset();
	start();
});

$("logud").addEventListener("click", async () => {
	await fetch("/api/logud", { method: "POST" }).catch(() => {});
	visLogin();
});

async function start() {
	if (dialog.open) dialog.close();
	let svar;
	try {
		svar = await fetch(`/api/status${foresp}`);
	} catch {
		$("undertitel").textContent = "Kalenderen kunne ikke hentes. Prøv at genindlæse siden.";
		return;
	}
	if (svar.status === 401) return visLogin();
	if (!svar.ok) {
		$("undertitel").textContent = "Kalenderen kunne ikke hentes. Prøv at genindlæse siden.";
		return;
	}
	status = await svar.json();
	gemt = hentGemt();
	$("overskrift").textContent = `${status.bruger}s julekalender ${status.aar}`;
	loginForm.hidden = true;
	$("ramme").hidden = false;
	opdaterUndertitel();
	bygPlade();
}

start();
