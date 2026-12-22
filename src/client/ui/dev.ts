/** Shows one screen with sample data, for looking at it: /dev.html?screen=title. Not part of the game. */
import "@fontsource/rozha-one/400.css";
import "@fontsource/khand/500.css";
import "@fontsource/khand/600.css";
import "@fontsource/khand/700.css";
import "@fontsource/kalam/700.css";
import { createScreens } from "./index.ts";

const root = document.querySelector<HTMLElement>("#screens") ?? document.body;
await Promise.all(
	["400 40px 'Rozha One'", "600 24px Khand", "700 24px Khand", "700 24px Kalam"].map((font) =>
		document.fonts.load(font),
	),
);
const screens = createScreens(root);
const which = new URLSearchParams(location.search).get("screen") ?? "title";
if (which === "title") console.log(await screens.title());
