import { copyFileSync, cpSync, mkdirSync } from "node:fs";

mkdirSync("../assets", { recursive: true });
cpSync("../docs/assets", "../assets", { recursive: true });
copyFileSync("../docs/index.html", "../index.html");
copyFileSync("../docs/index.html", "../404.html");
copyFileSync("../docs/index.html", "../docs/404.html");
copyFileSync("../docs/favicon.svg", "../favicon.svg");
