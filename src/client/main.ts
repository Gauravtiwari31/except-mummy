import "@fontsource/rozha-one";

const app = document.querySelector<HTMLElement>("#app");
if (app) {
	const title = document.createElement("h1");
	title.textContent = "Except Mummy";
	title.style.fontFamily = '"Rozha One", serif';
	app.append(title);
}
