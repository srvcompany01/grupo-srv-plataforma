import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // A interface veio pronta do Claude Design e é mantida como foi entregue: estas regras avisam, sem barrar.
  {
    files: ["src/components/**", "src/screens/**", "src/app/[[]*/client.tsx"],
    rules: Object.fromEntries(["immutability", "refs", "set-state-in-effect", "static-components", "rules-of-hooks"].map((r) => [`react-hooks/${r}`, "warn"])),
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Landing pages estáticas copiadas (arquivos prontos, de terceiros/gerados): não são código do app.
    "public/lp/**",
    // Cópia local do repositório (fora do git).
    "grupo-srv-plataforma/**",
  ]),
]);

export default eslintConfig;
