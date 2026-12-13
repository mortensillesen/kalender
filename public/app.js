// Lågernes blandede placering og størrelse styres af grid-template-areas i style.css.
// De ligger i talrækkefølge i HTML'en, så tastaturet går fra 1 til 24.
const STORE = new Set([6, 24]);
const LAGER_NOEGLE = "kalender-aabnede";

const plade = document.getElementById("plade");
const besked = document.getElementById("besked");
const dialog = document.getElementById("indhold");
// Testtilstandens parametre (?testdato=...&noegle=...) sendes videre til serveren.
const foresp = location.search;

let status = null;
let aabnede = new Set();

function hentAabnede(aar) {
	try {
		const gemt = JSON.parse(localStorage.getItem(LAGER_NOEGLE));
		if (gemt && gemt.aar === aar) return new Set(gemt.laager);
	} catch {}
	return new Set();
}

function gemAabnede() {
	try {
		localStorage.setItem(LAGER_NOEGLE, JSON.stringify({ aar: status.aar, laager: [...aabnede] }));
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

function bygPlade() {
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
		if (laast) {
			knap.setAttribute("aria-disabled", "true");
			knap.setAttribute("aria-label", `${ventetekst(nummer)}. Låst.`);
		} else {
			knap.setAttribute("aria-label", `Låge ${nummer}${aabnede.has(nummer) ? ", åbnet" : ""}`);
		}
		if (nummer === idagNummer) knap.classList.add("idag");
		if (!laast && aabnede.has(nummer)) knap.classList.add("aabnet");
		knap.addEventListener("click", () => klik(knap, nummer));
		plade.append(knap);
	}
	placerMotiv();
	new ResizeObserver(placerMotiv).observe(plade);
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
		data = await svar.json();
		if (!svar.ok) throw new Error(data.fejl);
	} catch (fejl) {
		visBesked(fejl.message || "Kunne ikke hente lågen. Prøv igen.");
		return;
	}
	const foersteGang = !aabnede.has(nummer);
	aabnede.add(nummer);
	gemAabnede();
	knap.classList.add("aabnet");
	// Første gang venter vi, til lågen er svunget op, før indholdet vises.
	const rolig = matchMedia("(prefers-reduced-motion: reduce)").matches;
	if (foersteGang && !rolig) await new Promise((r) => setTimeout(r, 900));
	knap.setAttribute("aria-label", `Låge ${nummer}, åbnet`);
	visIndhold(data);
}

// Én funktion pr. indholdstype. Nye typer tilføjes her.
const VISERE = {
	tekst(krop, data) {
		const p = document.createElement("p");
		p.textContent = data.tekst;
		krop.append(p);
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
};

function visIndhold(data) {
	document.getElementById("indhold-nummer").textContent = data.nummer;
	document.getElementById("indhold-titel").textContent = data.titel ?? "";
	const krop = document.getElementById("indhold-krop");
	krop.replaceChildren();
	(VISERE[data.type] ?? VISERE.tekst)(krop, data);
	dialog.showModal();
}

// Klik uden for dialogens indhold lukker den.
dialog.addEventListener("click", (e) => {
	if (e.target === dialog) dialog.close();
});

async function start() {
	const undertitel = document.getElementById("undertitel");
	try {
		const svar = await fetch(`/api/status${foresp}`);
		if (!svar.ok) throw new Error();
		status = await svar.json();
	} catch {
		undertitel.textContent = "Kalenderen kunne ikke hentes. Prøv at genindlæse siden.";
		return;
	}
	document.getElementById("aar").textContent = status.aar;
	aabnede = hentAabnede(status.aar);
	undertitel.textContent =
		status.aabenTil === 0 ? "Første låge åbner den 1. december"
		: status.aabenTil === 24 ? "Alle 24 låger kan åbnes"
		: `Låge 1 til ${status.aabenTil} kan åbnes`;
	bygPlade();
}

start();
