export default function LayoutAcesso({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      <div className="flex flex-col justify-center bg-azul px-6 py-8 text-white lg:px-16">
        <p className="text-3xl font-bold tracking-wide lg:text-5xl">GESTÃO AD</p>
        <div className="my-4 h-1 w-16 bg-dourado" />
        <p className="text-lg text-slate-200">Gestão Integrada da Atenção Domiciliar</p>
      </div>
      <main className="flex items-start justify-center px-6 py-10 lg:items-center">
        <div className="w-full max-w-md">{children}</div>
      </main>
    </div>
  );
}
