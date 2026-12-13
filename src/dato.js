// Datologik for kalenderen. Holdt fri af Worker-API'er, så den kan testes med node.

const TIDSZONE = "Europe/Copenhagen";

/** Dags dato i Danmark som "ÅÅÅÅ-MM-DD". */
export function datoIDanmark(tidspunkt = new Date()) {
	const dele = new Intl.DateTimeFormat("en-GB", {
		timeZone: TIDSZONE,
		year: "numeric",
		month: "2-digit",
		day: "2-digit",
	}).formatToParts(tidspunkt);
	const hent = (type) => dele.find((d) => d.type === type).value;
	return `${hent("year")}-${hent("month")}-${hent("day")}`;
}

/** Datoen hvor en låge åbner, som "ÅÅÅÅ-MM-DD". */
export function aabningsdato(nummer, aar) {
	return `${aar}-12-${String(nummer).padStart(2, "0")}`;
}

/** Højeste lågenummer der må åbnes på den givne dato (0 til 24). */
export function aabenTil(dato, aar) {
	if (dato < aabningsdato(1, aar)) return 0;
	if (dato > aabningsdato(24, aar)) return 24;
	return Number(dato.slice(8, 10));
}

export function erGyldigDato(tekst) {
	return /^\d{4}-\d{2}-\d{2}$/.test(tekst) && !Number.isNaN(Date.parse(tekst));
}
