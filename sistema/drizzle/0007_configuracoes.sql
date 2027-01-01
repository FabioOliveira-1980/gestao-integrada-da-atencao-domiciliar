CREATE TABLE "configuracoes" (
	"chave" text PRIMARY KEY NOT NULL,
	"valor" jsonb NOT NULL,
	"alterado_por" text NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
