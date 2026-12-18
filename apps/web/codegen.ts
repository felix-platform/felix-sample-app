import type { CodegenConfig } from "@graphql-codegen/cli";
export default {
  schema: "schema.graphql",
  documents: "src/features/**/*.graphql",
  generates: {
    "src/generated/": {
      preset: "client",
      presetConfig: { fragmentMasking: false },
      config: {
        scalars: { UUID: "string", Datetime: "string", Date: "string" },
        defaultScalarType: "unknown",
        useTypeImports: true,
      },
    },
  },
} satisfies CodegenConfig;
