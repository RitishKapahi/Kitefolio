import { cp, mkdir } from "node:fs/promises";

const source = new URL("../client/dist/", import.meta.url);
const destination = new URL("../public/", import.meta.url);

await mkdir(destination, { recursive: true });
await cp(source, destination, { recursive: true });
console.log("Copied the Vite build into Vercel's public asset directory.");
