// Gera public/painel.js a partir do SafeWayPainel.jsx (React + painel em um arquivo só).
//   npm run build:painel
// Se o SafeWayPainel.jsx estiver em outro lugar:  PAINEL_SRC=../meu-app/src/SafeWayPainel.jsx npm run build:painel
import { build } from "esbuild";
import path from "node:path";

const fonte = path.resolve(process.env.PAINEL_SRC || "../SafeWayPainel.jsx");
await build({
  stdin: {
    contents: `import { createRoot } from "react-dom/client";
               import Painel from ${JSON.stringify(fonte)};
               createRoot(document.getElementById("root")).render(<Painel />);`,
    resolveDir: process.cwd(), loader: "jsx",
  },
  bundle: true, minify: true, outfile: "public/painel.js",
  jsx: "automatic", loader: { ".jsx": "jsx" },
  nodePaths: [path.resolve("node_modules")],          // acha o React instalado aqui, mesmo com a fonte fora da pasta
  define: { "process.env.NODE_ENV": '"production"' },
  logLevel: "info",
});
